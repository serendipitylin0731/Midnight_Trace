import {
  canUseCard,
  isInterchange,
  legalMoves,
  probeBand,
  probeDirection,
  sameLine,
  useCard,
  visibleChances,
  visibleClues,
  visiblePlayers,
} from './engine'
import type { BoardMap, CardId, GameState, Move, Player, Side } from './types'

type Position = Pick<Player, 'line' | 'station'>
type Reach = {
  cost: Record<string, number>
  direct: Record<string, number>
  path: Record<string, string[]>
  exits: string[]
}
type Network = (origin: Position) => Reach
type Contact = Position & { age: number }
const networks = new WeakMap<BoardMap, Map<string, Network>>()

// Cache topology only. Each search state includes the arrival line, since
// the cheapest way to reach a station may be a poor way to leave it.
function network(state: GameState, side: Side): Network {
  const { map, settings } = state
  const die = side === 'runner' ? settings.runnerDie : settings.hunterDie
  const key = die + '/' + settings.transfer
  let versions = networks.get(map)
  if (!versions) networks.set(map, (versions = new Map()))
  const previous = versions.get(key)
  if (previous) return previous

  // Compile numbered vertices once per timetable. Each edge corresponds to
  // one physical hop, optionally preceded by a transfer at the source.
  const indices = new Map<string, Map<string | null, number>>()
  const nodes: Array<Position & { edges: { to: number; weight: number }[] }> = []
  const linesAt: Record<string, typeof map.lines> = {}
  function vertex(station: string, line: string | null) {
    let lines = indices.get(station)
    if (!lines) indices.set(station, (lines = new Map()))
    const found = lines.get(line)
    if (found !== undefined) return found
    lines.set(line, nodes.length)
    return nodes.push({ station, line, edges: [] }) - 1
  }
  for (const route of map.lines)
    for (const stop of route.stops) {
      ;(linesAt[stop] ??= []).push(route)
      vertex(stop, route.id)
      vertex(stop, null)
    }
  const feeAt = (p: Position, line: string) =>
    !p.line || sameLine(p.line, line) ? 0 : Math.max(1, (map.stations[p.station][3] ?? 1) + settings.transfer)
  for (const node of nodes) {
    for (const route of linesAt[node.station]) {
      const at = route.stops.indexOf(node.station)
      const count = route.stops.length
      const fee = feeAt(node, route.id)
      // Changing lines generally requires stopping before the die is spent.
      const weight = 1 + (fee ? fee + (fee > die ? 12 : (die - 1) / 4) : 0)
      for (const j of [at - 1, at + 1]) {
        const next = route.stops[route.loop ? (j + count) % count : j]
        if (next) node.edges.push({ to: vertex(next, route.id), weight })
      }
    }
  }

  // Reuse the search scratch space. We only need complete paths to exits,
  // never a full copy of every possible path between two stations.
  const best = new Float32Array(nodes.length)
  const cache = new Map<number, Reach>()
  const lookup: Network = (origin) => {
    const start = indices.get(origin.station)!.get(origin.line)!
    const cached = cache.get(start)
    if (cached) return cached
    const direct = { [origin.station]: 0 }
    for (const route of linesAt[origin.station]) {
      const at = route.stops.indexOf(origin.station)
      const fee = feeAt(origin, route.id)
      route.stops.forEach((target, i) => {
        const span = Math.abs(i - at)
        const distance = route.loop ? Math.min(span, route.stops.length - span) : span
        direct[target] = Math.min(direct[target] ?? Infinity, fee + distance)
      })
    }
    const cost = { [origin.station]: 0 }
    const reached = { [origin.station]: 0 }
    const queue = [{ id: start, spent: 0, prev: -1 }]
    best.fill(Infinity)
    best[start] = 0
    for (let i = 0; i < queue.length; i++) {
      const { id, spent } = queue[i]
      if (spent > best[id]) continue
      for (const { to, weight } of nodes[id].edges) {
        const total = spent + weight
        if (total >= best[to]) continue
        best[to] = total
        const station = nodes[to].station
        if (total < (cost[station] ?? Infinity)) {
          cost[station] = total
          reached[station] = queue.length
        }
        queue.push({ id: to, spent: total, prev: i })
      }
    }
    const path: Record<string, string[]> = {}
    const exits = map.exits.filter((s) => reached[s] !== undefined).sort((a, b) => cost[a] - cost[b])
    for (const exit of exits) {
      const stops: string[] = []
      for (let i = reached[exit]; i > 0; i = queue[i].prev) stops.push(nodes[queue[i].id].station)
      path[exit] = stops.reverse()
    }
    const reach = { cost, direct, path, exits }
    cache.set(start, reach)
    return reach
  }
  if (versions.size >= 4) versions.delete(versions.keys().next().value!)
  versions.set(key, lookup)
  return lookup
}

// Build a reverse lookup for each sensor location. It contains only public
// station geometry. The agent never queries the hidden runner's coordinate.
const probeTables = new WeakMap<BoardMap, Map<string, Map<string, Set<string>>>>()
function possibleStations(map: BoardMap, clue: GameState['clues'][number]) {
  let centers = probeTables.get(map)
  if (!centers) probeTables.set(map, (centers = new Map()))
  let groups = centers.get(clue.from)
  if (!groups) {
    centers.set(clue.from, (groups = new Map()))
    for (const station of Object.keys(map.stations)) {
      if (station === clue.from || map.exits.includes(station)) continue
      const direction = probeDirection(map, clue.from, station)
      for (const key of [direction, direction + probeBand(map, clue.from, station)]) {
        let options = groups.get(key)
        if (!options) groups.set(key, (options = new Set()))
        options.add(station)
      }
    }
  }
  return groups.get(clue.direction + (clue.band ?? ''))
}

function inferContact(state: GameState, id: string): Contact | undefined {
  const clues = state.clues.filter((c) => c.runnerId === id)
  const exact = clues.find((c) => c.station)
  if (exact?.station) return { station: exact.station, line: null, age: 0 }
  if (!clues.length) return
  const groups = clues
    .map((c) => possibleStations(state.map, c))
    .sort((a, b) => (a?.size ?? 0) - (b?.size ?? 0))
  const candidates = [...(groups[0] ?? [])].filter(
    (station) =>
      groups.every((g) => g?.has(station)) &&
      !state.players.some((p) => p.side === 'hunter' && p.station === station),
  )
  if (!candidates.length) return
  const last = state.sightings[id]
  const routes = network(state, 'runner')
  const origins = last
    ? [routes(last)]
    : state.map.runnerStarts.map((station) => routes({ station, line: null }))
  const elapsed = last ? Math.max(1, state.round - last.round) : state.round
  const range = state.settings.runnerDie * elapsed + 2
  const plausible = candidates.filter((station) => origins.some((r) => r.cost[station] <= range))
  // A previous sighting may be stale. Prefer reachable matches, but allow
  // detours made possible by a card, bonus or role-specific shortcut.
  const pool = plausible.length ? plausible : candidates
  const coords = state.map.stations
  let x = 0,
    y = 0
  for (const station of pool) {
    x += coords[station][0] / pool.length
    y += coords[station][1] / pool.length
  }
  const gap = (s: string) => (coords[s][0] - x) ** 2 + (coords[s][1] - y) ** 2
  const station = pool.reduce((a, b) => (gap(a) <= gap(b) ? a : b))
  return { station, line: null, age: pool.length === 1 ? 0 : pool.length < 6 ? 0.3 : 0.7 }
}

function contacts(state: GameState, side: Side): Contact[] {
  const shown = visiblePlayers(state, side)
  const result: Contact[] = []
  for (const player of state.players) {
    if (player.side === side || player.captured) continue
    const current = shown.find((p) => p.id === player.id)
    if (current) result.push({ station: current.station, line: current.line, age: 0 })
    else {
      if (side === 'hunter' && state.settings.vision === 'probe') {
        const estimate = inferContact(state, player.id)
        if (estimate) {
          result.push(estimate)
          continue
        }
      }
      const last = state.sightings[player.id]
      if (last)
        result.push({ ...last, age: Math.max(1, state.round - last.round + (side === 'hunter' ? 1 : 0)) })
    }
  }
  return result
}

function winningMoves(state: GameState, known: Contact[]) {
  const runner = state.players[state.turn].side === 'runner'
  return legalMoves(state).some((m) =>
    runner ? state.map.exits.includes(m.to) : known.some((c) => !c.age && c.station === m.to),
  )
}

/** Called after rolling. Card previews use deterministic effects only. */
function planCard(state: GameState, prefer: Preference): CardId | null {
  if (state.phase !== 'move' || state.usedCard) return null
  const actor = state.players[state.turn]
  const available = actor.hand.filter((card) => canUseCard(state, card))
  if (!available.length) return null
  const enemies = contacts(state, actor.side)
  if (winningMoves(state, enemies)) return null
  const runner = actor.side === 'runner'
  const sides = runner ? state.settings.runnerDie : state.settings.hunterDie
  for (const card of ['transfer', 'boost', 'sprint'] as const) {
    if (available.includes(card) && winningMoves(useCard(state, card), enemies)) return card
  }
  if (
    available.includes('scan') &&
    enemies.filter((e) => !e.age).length <
      state.players.filter((p) => !p.captured && p.side !== actor.side).length
  )
    return 'scan'
  const immune = actor.role === 'scout' && state.round === state.settings.pulse
  if (available.includes('cloak') && state.settings.vision === 'probe') {
    if (actor.role === 'scout' && state.round === 2) return null
    const pursuit = network(state, 'hunter')
    if (enemies.some((e) => pursuit(e).cost[actor.station] <= state.settings.radius + 2)) return 'cloak'
  } else if (available.includes('cloak') && !immune && state.round % state.settings.pulse === 0)
    return 'cloak'
  if (available.includes('jam')) return 'jam'
  if (available.includes('reroll') && state.die <= sides / 2) return 'reroll'
  if (available.includes('boost')) return 'boost'
  if (available.includes('sprint')) return 'sprint'
  if (available.includes('transfer')) {
    const free = planMove(useCard(state, 'transfer'), prefer)
    if (free.line && actor.line && !sameLine(free.line, actor.line) && free.path.length) return 'transfer'
  }
  if (available.includes('shield') && !actor.shield) return 'shield'
  if (
    available.includes('cloak') &&
    enemies.some(
      (e) => !e.age && network(state, 'hunter')(e).direct[actor.station] <= state.settings.hunterDie,
    )
  )
    return 'cloak'
  return null
}

function runnerScore(state: GameState, enemies: Contact[]) {
  const routes = network(state, 'runner')
  const pursuit = network(state, 'hunter')
  const hunters = enemies.map((e) => ({ reach: pursuit(e), weight: 1 / (1 + 0.7 * e.age) }))
  const die = state.settings.hunterDie
  return (m: Move) => {
    if (state.map.exits.includes(m.to)) return 1e4
    const reach = routes({ station: m.to, line: m.line })
    // Use the base die for one-line capture risk. Cards, passives and
    // unknown bonuses can change the actual odds.
    let safe = 1
    for (const h of hunters) {
      const p = Math.max(0, (die + 1 - (h.reach.direct[m.to] ?? Infinity)) / die)
      safe *= 1 - h.weight * Math.min(1, p)
    }
    let best = Infinity
    for (const exit of reach.exits) {
      const distance = reach.cost[exit]
      if (distance >= best) break
      let hazard = 0
      for (const h of hunters) {
        let risk = 0
        for (const stop of reach.path[exit]) {
          const gap = h.reach.cost[stop]
          risk = Math.max(risk, gap === 0 ? 9 : (die + 1 - gap) * 0.9)
        }
        hazard = Math.max(hazard, risk * h.weight)
      }
      best = Math.min(best, distance + hazard)
    }
    return -best - (1 - safe) * 15
  }
}

function hunterScore(state: GameState, enemies: Contact[]) {
  const actor = state.players[state.turn]
  const team = state.players.filter((p) => p.side === 'hunter')
  const pursuit = network(state, 'hunter')
  const escape = network(state, 'runner')
  const stride = (state.settings.runnerDie + 1) / 2
  // With no observation, cover approaches from the public spawn area.
  const targets = enemies.length
    ? enemies
    : state.map.runnerStarts.map((station) => ({
        station,
        line: null,
        age: state.round,
      }))
  const plans = targets.map((enemy) => {
    const route = escape(enemy)
    const order = [...team].sort((a, b) => pursuit(a).cost[enemy.station] - pursuit(b).cost[enemy.station])
    const rank = order.indexOf(actor)
    const exits = route.exits
    // The nearest unit closes on the last contact. Others cut across
    // plausible routes, aiming farther ahead as the trail goes cold.
    const target = exits[Math.max(0, rank - 1) % exits.length]
    const track = [enemy.station, ...(route.path[target] ?? [])]
    const lead = Math.floor((enemy.age + rank * 0.8) * stride)
    const intercept = track[Math.min(lead, track.length - 1)]
    const weight = Math.min(0.92, 0.36 * rank + 0.42 * enemy.age)
    return { enemy, intercept, weight }
  })
  return (m: Move) => {
    const reach = pursuit({ station: m.to, line: m.line })
    let best = -Infinity
    for (const { enemy, intercept, weight } of plans) {
      if (!enemy.age && enemy.station === m.to) return 1e4
      const dist = reach.cost[enemy.station] * (1 - weight) + reach.cost[intercept] * weight
      best = Math.max(best, -dist - enemy.age * 0.7)
    }
    return best
  }
}

function planMove(state: GameState, prefer: Preference): Move {
  const actor = state.players[state.turn]
  const enemies = contacts(state, actor.side)
  const score = actor.side === 'runner' ? runnerScore(state, enemies) : hunterScore(state, enemies)
  const chances = visibleChances(state, actor.side)
  const choices = legalMoves(state)
  if (!choices.length) throw new Error('请先掷骰，再选择路线')
  let top = choices[0],
    best = -Infinity
  for (const m of choices) {
    const value = score(m) + prefer(m, chances) + (m.path.length ? (chances.includes(m.to) ? 0.75 : 0.1) : 0)
    if (value > best) {
      top = m
      best = value
    }
  }
  return top
}

export interface Agent {
  chooseMove(state: GameState): Move
  chooseCard(state: GameState): CardId | null
}

type Preference = (m: Move, chances: string[]) => number
const interchanges = new WeakMap<BoardMap, Set<string>>()

// Each seat owns its tie-breaker. Bonuses are small compared with a one-stop
// detour. Nobody supplies destinations or plays cards for a teammate.
function preference(map: BoardMap, role: string): Preference {
  let hubs = interchanges.get(map)
  if (!hubs) {
    hubs = new Set<string>()
    for (const stop of Object.keys(map.stations)) if (isInterchange(map, stop)) hubs.add(stop)
    interchanges.set(map, hubs)
  }
  switch (role) {
    case 'guide':
    case 'dispatch':
      return (m) => (hubs.has(m.to) ? 0.08 : 0)
    case 'lucky':
    case 'medic':
      return (m, chances) => (m.path.length && chances.includes(m.to) ? 0.08 : 0)
    case 'scout':
      return (m) => (hubs.has(m.to) ? 0 : 0.06)
    case 'guard':
      return (m) => (map.exits.includes(m.to) ? 0.08 : 0)
    case 'radar':
      return (m) => (hubs.has(m.to) ? 0.06 : 0)
    case 'ace':
      return (m) => (m.transfer === 0 ? 0.04 : 0)
    default:
      return (m) => 0.01 * Math.min(m.path.length, 5)
  }
}

// Project the engine state before giving it to a decision function. Unknown
// seats remain in turn order, but have no coordinate. The real engine always
// resolves the returned action on the authoritative, unmasked state.
function observe(game: GameState, id: string): GameState {
  const actor = game.players[game.turn]
  if (actor.id !== id || actor.captured) throw new Error('智能体只能在自己的行动时决策')
  const visible = visiblePlayers(game, actor.side)
  const sightings: GameState['sightings'] = {}
  const players = game.players.map((p) => {
    if (p.id === id) return { ...actor, hand: [...actor.hand] }
    const seen = visible.find((v) => v.id === p.id)
    if (p.side !== actor.side && game.sightings[p.id]) sightings[p.id] = game.sightings[p.id]
    return {
      id: p.id,
      name: p.name,
      role: p.role,
      side: p.side,
      captured: p.captured,
      station: seen?.station ?? '',
      line: seen?.line ?? null,
      hand: [],
      hidden: false,
      shield: false,
      bonus: 0,
      revealed: !!seen,
    }
  })
  return {
    map: game.map,
    settings: game.settings,
    players,
    round: game.round,
    turn: game.turn,
    phase: game.phase,
    points: game.points,
    die: game.die,
    usedCard: game.usedCard,
    probed: game.probed,
    clues: visibleClues(game, actor.side),
    sightings,
    chances: visibleChances(game, actor.side),
    claimed: { runner: [], hunter: [] },
    seed: 0,
    logs: [],
    winner: game.winner,
    reason: '',
  }
}

function createAgent(map: BoardMap, id: string, role: string): Agent {
  const prefer = preference(map, role)
  return {
    chooseCard: (game) => planCard(observe(game, id), prefer),
    chooseMove: (game) => planMove(observe(game, id), prefer),
  }
}

export function createAgents(game: GameState): Record<string, Agent> {
  return Object.fromEntries(game.players.map((p) => [p.id, createAgent(game.map, p.id, p.role)]))
}

// Convenience entry points for a single active seat.
export function chooseCard(state: GameState) {
  const p = state.players[state.turn]
  return createAgent(state.map, p.id, p.role).chooseCard(state)
}

export function chooseMove(state: GameState) {
  const p = state.players[state.turn]
  return createAgent(state.map, p.id, p.role).chooseMove(state)
}

// Counterfactual for simulation only. Assign distinct exits greedily using
// public deployment points. Once posted, a guard stays even if a runner nears.
export function exitGuardPolicy(start: GameState, prioritizeCenter = false) {
  const routes = network(start, 'hunter')
  const available = [...start.map.exits]
  const targets = new Map<string, string>()
  const hunters = start.players.filter((p) => p.side === 'hunter')
  if (prioritizeCenter) {
    const escape = network(start, 'runner')
    const starts = start.map.runnerStarts.map((station) => escape({ station, line: null }))
    const proximity = (exit: string) => Math.min(...starts.map((r) => r.cost[exit]))
    available.sort((a, b) => proximity(a) - proximity(b))
    for (const exit of available.slice(0, hunters.length)) {
      const nearest = hunters.sort((a, b) => routes(a).cost[exit] - routes(b).cost[exit]).shift()!
      targets.set(nearest.id, exit)
    }
  }
  for (const p of hunters) {
    const reach = routes(p)
    const pool = available.length ? available : [...start.map.exits]
    const target = pool.sort((a, b) => reach.cost[a] - reach.cost[b]).shift()!
    targets.set(p.id, target)
  }
  return (s: GameState) => {
    const target = targets.get(s.players[s.turn].id)!
    const cost = (m: Move) => routes({ station: m.to, line: m.line }).cost[target]
    return legalMoves(s).reduce((best, m) => (cost(m) < cost(best) ? m : best))
  }
}
