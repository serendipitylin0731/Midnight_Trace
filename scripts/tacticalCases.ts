import { boards } from '../src/maps/catalog'
import { createGame, legalMoves } from '../src/game/engine'
import { availableMeetings, willEscape } from '../src/game/operations'
import { network } from '../src/game/rail'
import type { BoardMap, CardId, GameState, Move } from '../src/game/types'

// One decision at a time. Assertions use the resolved action, never the policy's score.
// The caller can run the very same positions through an older policy.
export type Result = { next: GameState; step?: Move }
export type Position = {
  name: string
  group: string
  state: GameState
  accepts: (after: Result) => boolean
  twin?: GameState
}

export function junction(lines: string[], runner: string, gates: string, hunters: string[], points: number) {
  const places = [...new Set(lines.join(''))]
  const map: BoardMap = {
    name: '测试',
    id: 'fixture',
    title: '岔线',
    description: '',
    mode: 'full',
    stations: Object.fromEntries(places.map((at, i) => [at, [i * 30, 0]])),
    lines: lines.map((v, i) => ({ id: String(1 + i), color: '#ffffff', stops: [...v] })),
    exits: [...gates],
    runnerStarts: [runner],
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
      gates: gates.length,
      transfer: 0,
      contacts: 1,
      refresh: 3,
      interval: 0,
    },
  }
  const s = createGame(map, map.settings, 51)
  s.phase = 'move'
  s.points = s.die = points
  s.round = 5
  for (const p of s.players) {
    p.ready = 13
    p.hand = []
  }
  return s
}
const escaped = (r: Result) => r.next.players[0].escaped
const caught = (r: Result) => r.next.players[0].captured
const straight = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
export function* positions(): Generator<Position> {
  for (const { board } of boards) {
    const build = () => {
      const s = createGame(board, board.settings, 319)
      s.phase = 'move'
      s.round = 5
      s.die = s.points = 3
      s.chances = []
      for (const p of s.players) {
        p.hand = []
        p.ready = 1
      }
      return s
    }
    const a = build()
    const person = a.players[0]
    const taken = new Set(a.players.slice(1).map((p) => p.station))
    person.ticket = true
    while (person.visits.length < (a.settings.contacts ?? 1))
      person.visits.push(availableMeetings(a, person)[0])
    const station = a.exits
      .flatMap((at) => [...network(board).adjacent.get(at)!])
      .find((at) => !taken.has(at) && !a.exits.includes(at))!
    person.station = station
    person.hand = ['boost', 'jam']
    if (!legalMoves(a).some((m) => willEscape(a, person, m))) throw Error(board.id + ' 没有直接撤离解')
    yield {
      name: board.title,
      group: '立即撤离',
      state: a,
      accepts: (r) => escaped(r) && !r.next.players[0].stats.cards && !r.next.players[0].stats.skills,
    }
    const b = build()
    b.turn = b.settings.runners
    const h = b.players[b.turn]
    const blocked = new Set(b.players.filter((p, i) => i !== b.turn && i !== 0).map((p) => p.station))
    const line = board.lines.find((l) => l.stops.length >= 9 && (!l.service || l.service === 'urban'))!
    const j = line.stops.findIndex(
      (_, i) =>
        i >= 1 && i + 2 < line.stops.length && !line.stops.slice(i - 1, i + 3).some((n) => blocked.has(n)),
    )
    if (j < 1) throw Error(board.id + ' 没有抓捕走廊')
    h.station = line.stops[j]
    h.line = line.id
    const target = b.players[0]
    target.station = line.stops[j + 2]
    target.revealed = true
    target.line = line.id
    b.sightings[target.id] = { station: target.station, round: b.round, line: line.id }
    b.intel.echoes = [-1, 1].map((k) => ({
      kind: 'decoy',
      station: line.stops[j + k],
      through: b.round,
      path: [],
    }))
    if (!legalMoves(b).some((m) => m.path.includes(target.station))) throw Error(board.id + ' 没有直接抓捕解')
    yield {
      name: board.title,
      group: '明牌抓捕',
      state: b,
      accepts: (r) => caught(r) && !r.next.players[b.turn].stats.probes,
    }
    const c = build()
    c.turn = c.settings.runners
    c.players[0].hidden = true
    const twin: GameState = { ...c, seed: 0xbadc0de, players: c.players.map((p) => ({ ...p })) }
    Object.assign(twin.players[0], {
      station: c.meetings[0],
      line: null,
      ticket: true,
      visits: [...c.meetings],
      hand: ['cloak'],
      ready: 3,
    })
    yield { name: board.title, group: '信息隔离', state: c, twin, accepts: () => true }
  }
  function scenario(group: string, name: string, state: GameState, accepts: Position['accepts']): Position {
    return { group, name, state, accepts }
  }
  for (const [gate, hand] of [
    ['F', ['boost', 'search']],
    ['G', ['boost', 'boost']],
    ['H', ['boost', 'sprint']],
    ['I', ['search', 'boost', 'sprint']],
    ['H', ['boost', 'anchor', 'boost']],
    ['G', ['boost', 'anchor', 'search']],
    ['H', ['boost', 'shroud', 'boost']],
    ['H', ['sprint', 'boost', 'reroll']],
  ] as [string, CardId[]][]) {
    const s = junction([straight], 'A', gate, ['Z'], 2)
    s.round = s.settings.rounds
    s.players[0].hand = hand
    yield scenario('末轮连用', hand.join('/') + '→' + gate, s, escaped)
  }
  for (const hand of [
    ['shield', 'turbo'],
    ['loud', 'turbo'],
    ['locker', 'turbo'],
    ['shield', 'turbo', 'boost'],
  ] as CardId[][]) {
    const stop = hand.length === 3 ? 'G' : hand[0] === 'locker' ? 'F' : 'E'
    const s = junction([straight], stop, 'AZ', ['A'], 1)
    s.turn = 1
    s.round = s.settings.rounds
    s.players[0].revealed = true
    s.players[1].hand = hand
    yield scenario('组合追击', hand.join('/'), s, caught)
  }
  for (const [gate, validator] of [
    ['F', 'B'],
    ['E', 'C'],
    ['H', 'G'],
    ['G', 'F'],
  ]) {
    const s = junction([straight], 'A', gate, ['Z'], 3)
    s.settings.rounds = s.round + 1
    s.map.mode = 'relay'
    s.ops.checkpoints = [validator]
    s.meetings = ['B', 'D']
    // A stop is mandatory before the last turn. The ticket can be punched on either leg.
    yield scenario(
      '验票联络',
      validator + '→' + gate,
      s,
      ({ next }) => next.players[0].visits.length === 1 && next.players[0].station === 'D',
    )
  }
  for (const method of ['heat', 'audit'])
    for (const origin of ['A', 'B']) {
      const s = junction([straight], 'B', 'Z', ['E', 'V'], 3)
      s.turn = 1
      s.players[0].station = 'C'
      s.sightings.runner1 = { station: origin, line: '1', round: 4 }
      s.intel.echoes = [{ kind: 'decoy', station: 'F', through: 5, path: [] }]
      s.intel.next = 7
      s.intel.reports = [
        {
          kind: 'focus',
          radius: 1,
          center: 'F',
          count: 1,
          cost: 3,
          round: 5,
          hunterId: 'hunter2',
          ...(method === 'heat' ? { heat: false } : { mixed: true }),
        },
      ]
      yield scenario('识别假人', (method === 'heat' ? '无热源' : '单个混杂') + ' / 上轮' + origin, s, caught)
    }
  for (const [n, from, goal] of [
    [1, 'C', 'F'],
    [2, 'D', 'H'],
    [3, 'E', 'J'],
    [4, 'F', 'L'],
  ] as const) {
    const s = junction([straight], from, 'A', ['Z'], n)
    s.ops.shift = { round: s.round + 1, closing: ['A'], opening: [goal] }
    s.settings.rounds = s.round + 1
    yield scenario(
      '预告改口',
      from + '→' + goal,
      s,
      (r) => r.step?.to === straight[straight.indexOf(from) + n],
    )
  }
  for (const fee of [2, 3, 4, 5]) {
    const s = junction(['ABCDE', 'CQRSTUVZ'], 'C', 'Q', ['Z'], fee - 1)
    s.map.stations.C[3] = fee
    s.players[0].line = '1'
    s.settings.rounds = s.round + 1
    yield scenario('预付换乘', '还差1点/' + fee, s, (r) => r.step?.deposit === fee - 1)
  }
  for (const [start, guard, nearest] of [
    ['F', 'C', 'H'],
    ['H', 'K', 'F'],
    ['G', 'D', 'I'],
    ['J', 'M', 'H'],
  ]) {
    const s = junction(['ABCDEFGHIJKLMNOP'], start, 'AP', [guard], 2)
    yield scenario('绕开封堵', start + '避开' + guard, s, (r) => r.step?.to === nearest)
  }
  for (const [spot, goal, threshold] of [
    ['B', 'N', 'H'],
    ['C', 'N', 'I'],
    ['D', 'O', 'J'],
    ['E', 'P', 'K'],
  ]) {
    const s = junction([straight], spot, goal, [straight[straight.indexOf(spot) + 9]], 3)
    s.round = 2
    s.turn = 1
    s.intel.energy = 0
    // The departure is stale. Close the only corridor; don't walk toward the far terminus.
    yield scenario('提前封堵', spot + '→' + goal, s, (r) => !!r.step && r.step.to <= threshold)
  }
  for (const [start, guard, oldGate] of [
    ['E', 'H', 'G'],
    ['F', 'I', 'H'],
    ['G', 'J', 'I'],
    ['H', 'K', 'J'],
  ]) {
    const s = junction([straight], start, oldGate, [guard], 1)
    s.settings.rounds = s.round + 1
    // Avoid the watched station for one roll when there is still a safe alternative on the other side.
    s.exits.push(straight[straight.indexOf(start) - 2])
    yield scenario('脱离视野', start + '避开' + guard, s, (r) => !!r.step && r.step.to < start)
  }
}
