import assert from 'node:assert/strict'
import test from 'node:test'
import {
  canProbe,
  canUseCard,
  createGame,
  legalMoves,
  move,
  probe,
  probeBand,
  probeDirection,
  probeRadius,
  roll,
  transferCost,
  useCard,
  visibleChances,
  visibleClues,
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

test('同种子可复现，JSON 存档可继续，旧状态和非法操作均无副作用', () => {
  const s = start({ chances: 3 })
  const before = JSON.stringify(s)
  assert.equal(useCard(s, 'boost'), s)
  assert.deepEqual(legalMoves(s), [])
  const rolled = roll(s)
  assert.equal(roll(rolled), rolled)
  assert.deepEqual(rolled.players[0].hand, ['transfer', 'cloak'])
  rolled.players[0].hand = ['boost', 'cloak']
  const boosted = useCard(rolled, 'boost')
  assert.equal(boosted.points, rolled.points + 2)
  assert.deepEqual(rolled.players[0].hand, ['boost', 'cloak'])
  assert.equal(useCard(boosted, 'cloak'), boosted)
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
  const after = probe(roll(next))
  const seen = visiblePlayers(after, 'hunter').find((p) => p.side === 'runner')!
  assert.equal(seen.station, 'E')
  assert.deepEqual(seen.hand, [])
  assert.equal(seen.stats.stops, 0)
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

test('不同阵营独立领取，固定周期重置机会站，满手牌必抽事件，全部即时事件均能触发', () => {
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
  const seen = new Set<string>()
  let drawn = false
  for (let seed = 1; seed <= 512; seed++) {
    const turn = start({ chances: 1 }, seed)
    if (play(turn, 'B').players[0].hand.length === 3) drawn = true
    turn.players[0].hand.push('jam')
    const result = play(turn, 'B')
    const name = events.find((e) =>
      result.logs.some((line) => line.type === 'chance' && line.text.includes(e.name)),
    )?.name
    assert.ok(name)
    seen.add(name)
    assert.equal(result.players[0].hand.length, 3)
  }
  assert.equal(seen.size, events.length)
  assert.equal(drawn, true)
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

test('飞影和引路人区分换乘站、普通站，夜猫首次避开定位需要留牌', () => {
  const swift = start({ runnerDie: 1 })
  swift.round = 3
  assert.equal(roll(swift).points, 2)
  swift.players[0].station = 'D'
  assert.equal(roll(swift).points, 1)
  const guide = start({ runnerDie: 1, runnerRoles: ['guide'] })
  assert.equal(roll(guide).points, 1)
  guide.players[0].station = 'D'
  assert.equal(roll(guide).points, 2)
  assert.equal(roll({ ...guide, round: 2 }).points, 1)
  const scout = start({ runnerRoles: ['scout'] })
  scout.round = 2
  scout.players[0].hand = ['shield']
  assert.equal(play(useCard(roll(scout), 'shield')).players[0].hidden, false)
  assert.equal(play(scout).players[0].hidden, true)
})

test('角色起手卡与白鸽的第四轮护盾被动', () => {
  assert.deepEqual(start({ runnerRoles: ['guide'] }).players[0].hand, ['reroll', 'cloak'])
  assert.deepEqual(start({ runnerRoles: ['scout'] }).players[0].hand, ['transfer', 'boost'])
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

test('主动探测下追方始终可见，逃方没有自动曝光，每位追踪者掷骰后各探测一次', () => {
  const s = start({ hunters: 2 })
  assert.equal(visiblePlayers(s, 'runner').length, 3)
  assert.equal(visiblePlayers(s, 'hunter').length, 2)
  assert.equal(canProbe(roll(s)), false)
  const first = play(s)
  assert.equal(first.players[0].revealed, false)
  assert.equal(probe(first), first)
  assert.equal(visiblePlayers(first, 'hunter').length, 2)
  const rolled = roll(first)
  assert.equal(canProbe(rolled), true)
  assert.deepEqual(rolled.players[1].hand, ['transfer'])
  rolled.players[1].hand = ['boost']
  const report = probe(rolled)
  assert.equal(report.probed, true)
  assert.equal(report.seed, rolled.seed)
  assert.equal(report.points, rolled.points)
  assert.equal(canUseCard(report, 'boost'), true)
  assert.equal(probe(report), report)
  assert.deepEqual(rolled.clues, [])
  assert.deepEqual(visibleClues(report, 'runner'), [])
  assert.deepEqual(visibleClues(report, 'hunter'), [
    {
      round: 1,
      hunterId: 'hunter1',
      runnerId: 'runner1',
      from: 'F',
      direction: '西',
      band: '1–4 站',
      station: null,
    },
  ])
  assert.equal(report.sightings.runner1, undefined)
  const second = roll(play(useCard(report, 'boost')))
  assert.equal(canProbe(second), true)
  assert.equal(visibleClues(second, 'hunter').length, 1)
  const lock = probe(second)
  assert.equal(lock.clues[1].station, 'C')
  assert.equal(lock.clues[1].direction, '北')
  assert.equal(lock.sightings.runner1.station, 'C')
  assert.equal(visiblePlayers(lock, 'hunter').length, 3)
  assert.ok(visibleLogs(lock, 'runner').some((entry) => entry.text.includes('位置已暴露')))
  const waiting = play(lock)
  assert.equal(visiblePlayers(waiting, 'hunter').length, 3)
  const hidden = play(waiting, 'B')
  assert.equal(visiblePlayers(hidden, 'hunter').length, 2)
  assert.deepEqual(hidden.clues, [])
  assert.equal(hidden.sightings.runner1.station, 'C')
  assert.equal(canProbe(roll(hidden)), true)
})

test('同方向同距离档返回完全相同的公开线索，远距离不泄露站名或精确距离', () => {
  const turn = roll(play(start({})))
  const alternate = structuredClone(turn)
  alternate.players[0].station = 'B'
  alternate.players[0].line = '1'
  const a = probe(turn),
    b = probe(alternate)
  assert.deepEqual(visibleClues(a, 'hunter'), visibleClues(b, 'hunter'))
  assert.deepEqual(visibleLogs(a, 'hunter'), visibleLogs(b, 'hunter'))
  assert.deepEqual(visiblePlayers(a, 'hunter'), visiblePlayers(b, 'hunter'))
  assert.deepEqual(legalMoves(a), legalMoves(b))
  assert.deepEqual(a.sightings, b.sightings)
  assert.equal(
    visibleLogs(a, 'hunter').some((entry) => entry.text.includes('C')),
    false,
  )
  const stops = Array.from({ length: 15 }, (_, i) => String(i))
  const chain = { ...map, lines: [{ id: '1', stops, color: '#fff' }] }
  assert.deepEqual(
    ['4', '5', '8', '9', '12', '13'].map((to) => probeBand(chain, '0', to)),
    ['1–4 站', '5–8 站', '5–8 站', '9–12 站', '9–12 站', '13+ 站'],
  )
  assert.deepEqual(
    ['D', 'X', 'Z', 'B'].map((to) => probeDirection(map, 'C', to)),
    ['东', '南', '西南', '西'],
  )
})

test('隐身只留下方向，夜猫第 2 轮不用牌时自动隐身。雷达偶数轮增强主动探测，不能看穿隐身', () => {
  const s = start({ radius: 2, hunterRoles: ['radar'] })
  const odd = probe(roll(play(s)))
  assert.equal(probeRadius(odd), 2)
  assert.equal(odd.clues[0].station, null)
  const even = roll(play(play(odd)))
  assert.equal(probeRadius(even), 3)
  assert.equal(visiblePlayers(even, 'hunter').length, 1)
  assert.equal(probe(even).clues[0].station, 'C')
  for (const role of ['swift', 'scout']) {
    const actor = roll({ ...start({ ...s.settings, runnerRoles: [role] }), round: 2 })
    const covert = probe(roll(play(role === 'swift' ? useCard(actor, 'cloak') : actor)))
    assert.equal(covert.players[0].hidden, true)
    assert.equal(covert.clues[0].direction, '西')
    assert.equal(covert.clues[0].station, null)
    assert.equal(covert.clues[0].band, null)
    assert.equal(covert.sightings.runner1, undefined)
    assert.equal(visiblePlayers(covert, 'hunter').length, 1)
    assert.equal(play(play(covert)).players[0].hidden, false)
    actor.players[0].hand = ['shield']
    assert.equal(play(useCard(actor, 'shield')).players[0].hidden, false)
  }
})

test('多目标探测独立结算，移除被捕者线索，直接提交行程也会生成本席的线索', () => {
  const initial = start({ radius: 3, runners: 2, hunters: 2 })
  const first = probe(roll(play(play(initial))))
  assert.deepEqual(
    first.clues.map((c) => c.station),
    ['C', null],
  )
  const caught = play({ ...first, points: 3 }, 'C')
  assert.deepEqual(
    caught.clues.map((c) => c.runnerId),
    ['runner2'],
  )
  const second = probe(roll(caught))
  assert.deepEqual(
    second.clues.map((c) => c.runnerId),
    ['runner2', 'runner2'],
  )
  assert.equal(probe(second), second)
  const automatic = play(roll(play(play(initial))))
  assert.deepEqual(automatic.clues, first.clues)
  assert.equal(automatic.probed, false)
  const once = probe(roll(automatic))
  assert.deepEqual(
    once.clues.map((c) => c.hunterId),
    ['hunter1', 'hunter1', 'hunter2', 'hunter2'],
  )
  assert.equal(probe(once), once)
})
