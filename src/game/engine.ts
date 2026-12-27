import { cards, events } from './cards'
import { roleIds, roles } from './roles'
import type {
  BoardMap,
  CardId,
  GameLog,
  GameState,
  Line,
  Move,
  Player,
  ProbeClue,
  Settings,
  Side,
} from './types'

// All public transitions return new states. This cache holds only static geometry.
// Distances count station edges, never visual pixels or transfer fares.
type Network = {
  lines: Map<string, Line[]>
  hubs: Set<string>
  shared: Set<string>
  adjacent: Map<string, Set<string>>
  distances: Map<string, Map<string, number>>
}
const networks = new WeakMap<BoardMap, Network>()

// A/B are service patterns of the same numbered line. Different numbered
// lines sharing a physical section (e.g. Shanghai 3 and 4) remain distinct.
export function sameLine(a: string, b: string) {
  return a === b || (/^\d+[AB]$/.test(a) && /^\d+[AB]$/.test(b) && a.slice(0, -1) === b.slice(0, -1))
}

function network(map: BoardMap): Network {
  const known = networks.get(map)
  if (known) return known
  const lines = new Map<string, Line[]>()
  const adjacent = new Map<string, Set<string>>()
  for (const line of map.lines) {
    const stops = line.stops
    for (const [i, stop] of stops.entries()) {
      if (!lines.has(stop)) lines.set(stop, [])
      lines.get(stop)!.push(line)
      if (!adjacent.has(stop)) adjacent.set(stop, new Set())
      const neighbors = adjacent.get(stop)!
      if (i > 0 || line.loop) neighbors.add(stops[(i - 1 + stops.length) % stops.length])
      if (i + 1 < stops.length || line.loop) neighbors.add(stops[(i + 1) % stops.length])
    }
  }
  const hubs = new Set<string>(),
    shared = new Set<string>()
  for (const [station, routes] of lines) {
    if (routes.some((r) => !sameLine(r.id, routes[0].id))) hubs.add(station)
    if (routes.some((r, i) => routes.slice(i + 1).some((t) => sameLine(r.id, t.id)))) shared.add(station)
  }
  const result = { lines, hubs, shared, adjacent, distances: new Map() }
  networks.set(map, result)
  return result
}

export function isInterchange(map: BoardMap, station: string) {
  return network(map).hubs.has(station)
}

function distance(map: BoardMap, from: string, to: string) {
  const graph = network(map)
  let lengths = graph.distances.get(from)
  if (!lengths) {
    lengths = new Map([[from, 0]])
    const queue = [from]
    for (let i = 0; i < queue.length; i++) {
      const d = lengths.get(queue[i])! + 1
      for (const next of graph.adjacent.get(queue[i]) ?? []) {
        if (!lengths.has(next)) {
          lengths.set(next, d)
          queue.push(next)
        }
      }
    }
    graph.distances.set(from, lengths)
  }
  return lengths.get(to) ?? Infinity
}

// Mulberry32 keeps the next draw reproducible even after reloading JSON.
function random(s: GameState, limit: number) {
  let n = (s.seed = (s.seed + 0x6d2b79f5) >>> 0)
  n = Math.imul(n ^ (n >>> 15), n | 1)
  n ^= n + Math.imul(n ^ (n >>> 7), n | 61)
  return Math.floor((((n ^ (n >>> 14)) >>> 0) / 4294967296) * limit)
}

function copyState(s: GameState): GameState {
  return {
    ...s,
    players: s.players.map((p) => ({ ...p, hand: [...p.hand] })),
    clues: [...(s.clues ?? [])],
    logs: [...s.logs],
    sightings: { ...s.sightings },
    claimed: { runner: [...s.claimed.runner], hunter: [...s.claimed.hunter] },
  }
}

function log(
  s: GameState,
  type: GameLog['type'],
  text: string,
  audience: Side | 'both' = 'both',
  side?: Side,
) {
  s.logs.push({ round: s.round, text, audience, type, side })
}

function opposite(side: Side): Side {
  return side === 'hunter' ? 'runner' : 'hunter'
}

function isPublic(s: GameState, p: Player) {
  return s.settings.vision === 'open' || (s.settings.vision !== 'fog' && p.side === 'hunter')
}

function detected(s: GameState, p: Player) {
  if (isPublic(s, p) || p.revealed) return true
  if (s.settings.vision === 'probe') return false
  return s.players.some((other) => {
    if (other.captured || other.side === p.side) return false
    const extra = other.role === 'radar' && s.round % 2 === 0 ? 1 : 0
    const radius = p.hidden ? Math.min(s.settings.radius, 1) : s.settings.radius + extra
    return distance(s.map, p.station, other.station) <= radius
  })
}

function remember(s: GameState) {
  for (const p of s.players) {
    if (p.captured) delete s.sightings[p.id]
    else if (detected(s, p)) {
      s.sightings[p.id] = { station: p.station, line: p.line, round: s.round }
    }
  }
}

export function visiblePlayers(s: GameState, side: Side): Player[] {
  const out: Player[] = []
  for (const p of s.players) {
    if (p.captured) continue
    if (p.side === side) out.push(p)
    else if (detected(s, p))
      out.push({ ...p, hand: [], shield: false, bonus: 0, hidden: false, revealed: false })
  }
  return out
}

export function visibleLogs(s: GameState, side: Side) {
  return s.logs.filter((entry) => entry.audience === 'both' || entry.audience === side)
}

export function visibleChances(s: GameState, side: Side) {
  return s.chances.filter((stop) => !s.claimed[side].includes(stop))
}

// Only report information a hunter can know. In particular, distant clues
// contain neither a target station nor exact network distance or route.
export function visibleClues(s: GameState, side: Side): ProbeClue[] {
  return side === 'hunter' && s.settings.vision === 'probe' ? (s.clues ?? []) : []
}

const directions = ['东', '东南', '南', '西南', '西', '西北', '北', '东北']
export function probeDirection(map: BoardMap, from: string, to: string): string {
  const [x, y] = map.stations[from]
  const [tx, ty] = map.stations[to]
  const angle = Math.atan2(ty - y, tx - x)
  return directions[(Math.round((angle * 4) / Math.PI) + 8) % 8]
}

export function probeBand(map: BoardMap, from: string, to: string): string {
  const steps = distance(map, from, to)
  return steps <= 4 ? '1–4 站' : steps <= 8 ? '5–8 站' : steps <= 12 ? '9–12 站' : '13+ 站'
}

export function probeRadius(s: GameState): number {
  return s.settings.radius + Number(s.players[s.turn].role === 'radar' && s.round % 2 === 0)
}

export function canProbe(s: GameState): boolean {
  return (
    s.settings.vision === 'probe' && s.phase === 'move' && !s.probed && s.players[s.turn].side === 'hunter'
  )
}

export function probe(state: GameState): GameState {
  if (!canProbe(state)) return state
  const s = copyState(state)
  const hunter = s.players[s.turn]
  const from = hunter.station
  s.probed = true
  for (const runner of s.players) {
    if (runner.side !== 'runner' || runner.captured) continue
    const station =
      !runner.hidden && distance(s.map, from, runner.station) <= probeRadius(s) ? runner.station : null
    const direction = probeDirection(s.map, from, runner.station)
    const band = runner.hidden ? null : probeBand(s.map, from, runner.station)
    s.clues.push({ round: s.round, hunterId: hunter.id, runnerId: runner.id, from, direction, band, station })
    if (station) runner.revealed = true
    const result = station ? '定位至' + station : direction + '方 · ' + (band ?? '距离未知')
    log(s, 'system', hunter.name + ' 探测' + runner.name + ' · ' + result, 'hunter', 'hunter')
    log(
      s,
      'system',
      hunter.name + ' 探测' + runner.name + (station ? '，位置已暴露' : '，未能精确定位'),
      'runner',
      'hunter',
    )
  }
  remember(s)
  return s
}

function refreshChances(s: GameState, first: boolean) {
  // Moving a marker away from an occupied station would give away hidden positions.
  const pool = Object.keys(s.map.stations).filter((stop) => !s.map.exits.includes(stop))
  const points = first
    ? [...new Set(s.map.chanceStarts)].filter((stop) => pool.includes(stop)).slice(0, s.settings.chances)
    : []
  const available = pool.filter((stop) => !points.includes(stop))
  while (points.length < s.settings.chances && available.length > 0) {
    points.push(available.splice(random(s, available.length), 1)[0])
  }
  s.chances = points
  s.claimed = { runner: [], hunter: [] }
}

export function createGame(map: BoardMap, settings: Settings = map.settings, seed = Date.now()): GameState {
  const { runners, hunters, rounds, runnerDie, hunterDie, refresh, radius, chances, pulse } = settings
  if (
    ![runners, hunters, rounds, runnerDie, hunterDie, refresh].every((n) => Number.isInteger(n) && n >= 1) ||
    ![radius, chances, pulse].every((n) => Number.isInteger(n) && n >= 0) ||
    runners > map.runnerStarts.length ||
    hunters > map.hunterStarts.length
  ) {
    throw new RangeError('人数、骰面、回合或刷新参数与地图不匹配')
  }
  const players: Player[] = []
  for (const side of ['runner', 'hunter'] as const) {
    const escape = side === 'runner'
    const count = escape ? runners : hunters
    const lineup = escape ? settings.runnerRoles : settings.hunterRoles
    const defaults = roleIds(side)
    for (let i = 0; i < count; i++) {
      const station = (escape ? map.runnerStarts : map.hunterStarts)[i]
      if (!network(map).lines.has(station) || players.some((p) => p.station === station)) {
        throw new RangeError('无效或重复的出生站 ' + station)
      }
      const label = escape ? '逃跑者' : '追踪者'
      const chosen = lineup?.[i]
      const role =
        chosen && roles[chosen]?.side === side
          ? chosen
          : (defaults.find(
              (id) => !players.some((p) => p.role === id) && !lineup?.slice(i + 1, count).includes(id),
            ) ?? defaults[i % defaults.length])
      const hand: CardId[] = escape
        ? [
            role === 'guide' ? 'reroll' : 'transfer',
            settings.vision === 'open' ? 'shield' : role === 'scout' ? 'reroll' : 'cloak',
          ]
        : [i === 0 && (settings.vision === 'fog' || settings.vision === 'pulse') ? 'scan' : 'transfer']
      players.push({
        id: side + (i + 1),
        name: count === 1 ? label : label + ' ' + String(i + 1).padStart(2, '0'),
        side,
        role,
        station,
        line: null,
        hand,
        captured: false,
        bonus: 0,
        hidden: false,
        revealed: false,
        shield: role === 'medic' || role === 'guard',
      })
    }
  }
  const s: GameState = {
    map,
    settings: { ...settings },
    seed: seed >>> 0,
    round: 1,
    turn: 0,
    players,
    phase: 'roll',
    die: 0,
    points: 0,
    usedCard: null,
    probed: false,
    clues: [],
    chances: [],
    claimed: { runner: [], hunter: [] },
    logs: [],
    sightings: {},
    winner: null,
    reason: '',
  }
  refreshChances(s, true)
  remember(s)
  log(s, 'system', map.name + ' · 追逃开始，逃跑者先行动')
  for (const p of players) log(s, 'system', p.name + ' 从' + p.station + '出发', p.side, p.side)
  return s
}

function dieSize(s: GameState) {
  return s.players[s.turn].side === 'runner' ? s.settings.runnerDie : s.settings.hunterDie
}

function actionPoints(s: GameState, p: Player) {
  const hub = isInterchange(s.map, p.station)
  const swift = p.role === 'swift' && (hub || s.die >= 2)
  const periodic = (swift || p.role === 'hound') && s.round % 3 === 0
  const shortcut = p.role === 'guide' && !hub && s.round % 2 === 1 && s.die === 1
  const steady = s.die === 1 && (p.role === 'ace' || (p.role === 'lucky' && s.round % 2 === 0))
  const protectedStride = p.role === 'medic' && p.shield && s.round % 4 === 0
  const scout = p.role === 'scout' && s.settings.vision === 'open' && s.round === 1
  return Math.max(1, s.die + p.bonus + (periodic || shortcut || steady || protectedStride || scout ? 1 : 0))
}

export function roll(state: GameState): GameState {
  if (state.phase !== 'roll') return state
  const s = copyState(state)
  const p = s.players[s.turn]
  s.die = random(s, dieSize(s)) + 1
  s.points = actionPoints(s, p)
  s.phase = 'move'
  log(
    s,
    'roll',
    p.name + ' 掷出 ' + s.die + ' 点' + (s.points !== s.die ? '，可用 ' + s.points + ' 点' : ''),
    p.side,
    p.side,
  )
  return s
}

export function transferCost(s: GameState, p: Player, lineId: string) {
  if (!p.line || sameLine(p.line, lineId) || (s.players[s.turn].id === p.id && s.usedCard === 'transfer'))
    return 0
  const discount = (p.role === 'guide' || p.role === 'dispatch') && s.round % 2 === 0 ? 1 : 0
  return Math.max(1, (s.map.stations[p.station][3] ?? 1) + s.settings.transfer) - discount
}

export function canUseCard(s: GameState, id: CardId): boolean {
  const p = s.players[s.turn]
  if (s.phase !== 'move' || s.usedCard || !p.hand.includes(id)) return false
  if (cards[id].side !== 'both' && cards[id].side !== p.side) return false
  switch (id) {
    case 'transfer':
      return !!network(s.map)
        .lines.get(p.station)
        ?.some((line) => transferCost(s, p, line.id) > 0)
    case 'reroll':
      return s.die < dieSize(s)
    case 'shield':
      return !p.shield
    case 'scan':
      return s.settings.vision === 'pulse' || s.settings.vision === 'fog'
    case 'cloak':
      return s.settings.vision !== 'open'
    default:
      return true
  }
}

function absorb(s: GameState, p: Player, name: string) {
  if (!p.shield) return false
  p.shield = false
  log(s, 'card', p.name + ' 用护盾抵消了' + name, p.side, p.side)
  return true
}

export function useCard(state: GameState, id: CardId): GameState {
  if (!canUseCard(state, id)) return state
  const s = copyState(state)
  const p = s.players[s.turn]
  p.hand.splice(p.hand.indexOf(id), 1)
  s.usedCard = id
  log(s, 'card', p.name + ' 使用了' + cards[id].name, p.side, p.side)
  switch (id) {
    case 'boost':
      s.points += 2
      break
    case 'sprint':
      s.points += 3
      break
    case 'reroll': {
      const result = random(s, dieSize(s)) + 1
      s.die = Math.max(result, s.die)
      s.points = actionPoints(s, p)
      log(s, 'roll', '重掷得到 ' + result + '，保留 ' + s.die + ' 点', p.side, p.side)
      break
    }
    case 'shield':
      p.shield = true
      break
    case 'cloak':
      p.hidden = true
      if (s.settings.vision !== 'probe') p.revealed = false
      break
    case 'scan':
      for (const other of s.players) {
        if (other.side !== p.side && !other.captured && !other.hidden) {
          other.revealed = true
          log(s, 'card', other.name + ' 被扫描定位', other.side, other.side)
        }
      }
      remember(s)
      break
    case 'jam':
      for (const other of s.players) {
        if (other.side !== p.side && !other.captured && !absorb(s, other, '干扰')) {
          other.bonus--
          log(s, 'card', other.name + ' 受到干扰，下次行动点 −1', other.side, other.side)
        }
      }
      break
    // 换乘卡的效果在 transferCost 中读取。
  }
  return s
}

export function legalMoves(s: GameState): Move[] {
  if (s.phase !== 'move') return []
  const p = s.players[s.turn]
  const visible = visiblePlayers(s, p.side)
  const moves: Move[] = [{ to: p.station, path: [], line: p.line, transfer: 0, cost: 0 }]
  for (const line of network(s.map).lines.get(p.station) ?? []) {
    const transfer = transferCost(s, p, line.id)
    if (p.line && !sameLine(p.line, line.id) && s.points >= transfer) {
      moves.push({ to: p.station, line: line.id, path: [], transfer, cost: transfer })
    }
    const stops = line.stops
    const origin = stops.indexOf(p.station)
    for (const direction of [-1, 1]) {
      const path: string[] = []
      for (let step = 1; step + transfer <= s.points && step < stops.length; step++) {
        const index = origin + step * direction
        if (!line.loop && (index < 0 || index >= stops.length)) break
        const to = stops[(index + stops.length) % stops.length]
        path.push(to)
        const occupant = visible.find((other) => other.station === to)
        if (occupant?.side === p.side) continue // Can pass but cannot stack.
        if (occupant && p.side === 'runner') break
        moves.push({ to, line: line.id, transfer, path: [...path], cost: step + transfer })
        if (occupant) break // A capture ends the action at the contact station.
      }
    }
  }
  if (!network(s.map).shared.has(p.station)) return moves
  const unique = new Map<string, Move>()
  for (const m of moves) {
    const key = m.line?.match(/^\d+[AB]$/) ? m.line.slice(0, -1) : m.line
    const path = key + '\0' + m.path.join('\0')
    if (!unique.has(path) || m.line === p.line) unique.set(path, m)
  }
  return [...unique.values()]
}

function chance(s: GameState, p: Player) {
  s.claimed[p.side].push(p.station)
  if (p.hand.length < 3 && random(s, 10) < 6) {
    const pool = (Object.keys(cards) as CardId[]).filter(
      (id) =>
        (cards[id].side === 'both' || cards[id].side === p.side) &&
        (s.settings.vision !== 'open' || !['scan', 'cloak', 'sprint'].includes(id)) &&
        (s.settings.vision !== 'probe' || id !== 'scan') &&
        !p.hand.includes(id),
    )
    const id = pool[random(s, pool.length)]
    p.hand.push(id)
    log(s, 'chance', p.name + ' 获得' + cards[id].name, p.side, p.side)
    return
  }
  const event = events[random(s, events.length)]
  if (event.bad && absorb(s, p, event.name)) return
  let effect: string = event.desc
  switch (event.id) {
    case 'express':
      p.bonus += 2
      break
    case 'green':
      p.bonus++
      break
    case 'crowd':
      p.bonus--
      break
    case 'delay':
      p.bonus -= 2
      break
    case 'vest':
      if (p.shield) {
        p.bonus++
        effect = '下次行动点 +1'
      } else {
        p.shield = true
        effect = '获得一次护盾'
      }
      break
    case 'alert':
      if (isPublic(s, p) || p.revealed) {
        p.bonus--
        effect = '下次行动点 −1'
      } else {
        p.hidden = false
        p.revealed = true
        effect = '暴露至下次移动'
      }
      break
  }
  log(s, 'chance', p.name + ' · ' + event.name + '，' + effect, p.side, p.side)
}

function finish(s: GameState, winner: Side, reason: string) {
  s.winner = winner
  s.reason = reason
  s.phase = 'end'
  log(s, 'system', reason, 'both', winner)
}

function nextTurn(s: GameState) {
  do {
    s.turn++
    if (s.turn === s.players.length) {
      s.turn = 0
      s.round++
      if (s.settings.chances > 0 && (s.round - 1) % s.settings.refresh === 0) {
        refreshChances(s, false)
        log(s, 'system', '机会站已刷新')
      }
    }
  } while (s.players[s.turn].captured)
  s.usedCard = null
  s.probed = false
  s.points = 0
  s.die = 0
  s.phase = 'roll'
}

export function move(state: GameState, choice: Move): GameState {
  // Validate the entire path. A destination can lie on two lines or two arcs of a loop.
  const route = legalMoves(state).find(
    (m) =>
      m.line === choice.line &&
      m.to === choice.to &&
      m.path.length === choice.path.length &&
      m.path.every((station, i) => choice.path[i] === station),
  )
  if (!route) return state
  const s = copyState(state)
  const p = s.players[s.turn]
  const start = p.station
  p.bonus = 0
  if (p.side === 'runner') s.clues = s.clues.filter((c) => c.runnerId !== p.id)
  p.hidden =
    s.usedCard === 'cloak' ||
    (s.settings.vision === 'probe' && p.role === 'scout' && s.round === 2 && !s.usedCard)
  const pulse =
    p.side === 'runner' &&
    (s.settings.vision === 'pulse' || s.settings.vision === 'fog') &&
    s.settings.pulse > 0 &&
    s.round % s.settings.pulse === 0 &&
    !(p.role === 'scout' && s.round === s.settings.pulse && !s.usedCard)
  p.revealed = s.usedCard === 'sprint' || (pulse && !p.hidden)

  // Unknown opponents must never affect the highlighted paths. Resolve the first
  // encounter here, preserving the most recent free stop in case of a blockade.
  for (const stop of route.path) {
    const other = s.players.find((q) => !q.captured && q.station === stop)
    if (!other) {
      p.station = stop
    } else if (other.side !== p.side) {
      if (p.side === 'hunter') {
        p.station = stop
        p.revealed = true
        other.captured = true
        s.clues = s.clues.filter((c) => c.runnerId !== other.id)
        log(s, 'capture', p.name + ' 在' + stop + '抓获' + other.name, 'both', p.side)
      } else {
        p.hidden = false
        p.revealed = true
        other.revealed = true
        log(s, 'capture', other.name + ' 封堵' + stop + '，' + p.name + ' 止步' + p.station, 'both', 'hunter')
      }
      break
    }
  }

  if (p.station !== start) {
    p.line = route.line
    log(s, 'move', p.name + ' 乘' + p.line + '号线到达' + p.station, p.side, p.side)
    if (visibleChances(s, p.side).includes(p.station)) chance(s, p)
  } else if (!route.path.length && p.line !== route.line) {
    p.line = route.line
    log(
      s,
      'move',
      p.name + ' 在' + start + '换乘' + p.line + '号线，消耗 ' + route.cost + ' 点',
      p.side,
      p.side,
    )
  } else {
    log(s, 'move', p.name + ' 留在' + p.station, p.side, p.side)
  }
  if (detected(s, p)) {
    log(s, 'move', p.name + ' 位于' + p.station, opposite(p.side), p.side)
    if (pulse && !p.hidden) log(s, 'system', p.name + ' 触发周期定位', p.side, p.side)
  }
  remember(s)

  if (p.side === 'runner' && s.map.exits.includes(p.station)) {
    finish(s, 'runner', p.name + ' 从' + p.station + '成功撤离')
  } else if (!s.players.some((q) => q.side === 'runner' && !q.captured)) {
    finish(s, 'hunter', '追踪者已抓获全部逃跑者')
  } else if (s.round >= s.settings.rounds && s.turn === s.players.length - 1) {
    finish(s, 'hunter', '撤离时间耗尽，追踪者完成封锁')
  } else {
    nextTurn(s)
    if (s.round !== state.round && s.players.some((other) => other.role === 'radar')) remember(s)
  }
  return s
}
