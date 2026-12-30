import { diceTrait } from './passives'
import { baseLine, changeFare, network, rideFare, sameLine } from './rail'
import type { BoardMap, GameState, Leg, Line, Move, Player } from './types'

export interface Journey {
  stops: string[]
  cost: number
  legs: Leg[]
}
export type Travel = {
  modifier: number
  prepaid?: number
  discount?: number
  passes?: number
  slow?: string
  express?: string
  stride?: number
  direct?: boolean
  connector?: boolean
}
export function travelRules(s: GameState, p: Player): Travel {
  const discount = (p.role === 'guide' || p.role === 'dispatch') && s.round % 2 === 0 ? 1 : 0
  const roll = diceTrait(s, p),
    m = s.mods
  return {
    modifier: s.settings.transfer + Number(s.ops.now?.id === 'gates'),
    prepaid: p.prepaid,
    slow: s.ops.now?.id === 'work' ? s.ops.now.line : undefined,
    express: s.ops.now?.id === 'bypass' ? s.ops.now.line : undefined,
    discount: discount + (m.discount ?? 0) + (roll.discount ?? 0),
    passes: (m.pass ?? 0) + (roll.pass ?? 0),
    stride: m.stride,
    direct: m.direct,
    connector: m.connector,
  }
}
export function transferCost(s: GameState, p: Player, lineId: string) {
  const rules = travelRules(s, p)
  return rules.passes
    ? 0
    : afterDiscounts(changeFare(s.map, p.station, p.line, lineId, rules.modifier), rules, true)
}
function afterDiscounts(fee: number, rules: Travel, origin: boolean) {
  return Math.max(0, fee - (rules.discount ?? 0) - (origin ? (rules.prepaid ?? 0) : 0))
}
// Even a low die can eventually fund a long airport interchange. A player
// can only bank points by giving up the whole move. Reserve effects already
// convert unspent points to a future bonus and take precedence.
export function depositOnHold(s: GameState, p: Player, rules: Travel) {
  if (!p.line || s.phase !== 'move' || rules.direct || rules.passes || s.afters.includes('reserve')) return 0
  const graph = network(s.map)
  if (!graph.hubs.has(p.station)) return 0
  for (const line of graph.lines.get(p.station)!) {
    const fee = changeFare(s.map, p.station, p.line, line.id, rules.modifier)
    if (afterDiscounts(fee, rules, true) > s.points) return s.points
  }
  return 0
}
export function segmentFare(line: Line, count: number, rules: Travel) {
  let fare = rideFare(line.service, count)
  if (rules.connector && (line.service === 'walk' || line.service === 'shuttle')) fare = count
  if (rules.stride && (!line.service || line.service === 'urban' || line.service === 'tram'))
    fare = count - Math.floor(count / rules.stride)
  if (line.id === rules.slow) return fare + 1
  if (line.id === rules.express) return Math.max(1, fare - 1)
  return fare
}
// A hunter may have to get off partway through a leg. Fast services charge
// for a continuous ride, so subtracting the number of missed stops is wrong.
export function fareThrough(s: GameState, route: Move, stops: number) {
  if (stops >= route.path.length) return route.cost
  let spent = 0
  for (const leg of route.legs) {
    if (!stops) break
    spent += leg.transfer
    if (stops < leg.steps) {
      const line = s.map.lines.find((l) => l.id === leg.line)!
      return spent + segmentFare(line, stops, travelRules(s, s.players[s.turn]))
    }
    spent += leg.ride
    stops -= leg.steps
  }
  return spent
}
type Cursor = {
  at: string
  line: string | null
  spent: number
  passes: number
  prev?: Cursor
  leg?: Leg
  direction?: number
  first?: string
  passed?: boolean
  stamp?: boolean
  depth: number
}
function trace(cursor: Cursor, map: BoardMap): Move {
  const chain: Cursor[] = []
  for (let v: Cursor | undefined = cursor; v?.leg; v = v.prev) chain.push(v)
  const path: string[] = [],
    legs: Leg[] = []
  let transfer = 0
  const graph = network(map)
  for (const c of chain.reverse()) {
    const leg = c.leg!
    const line = graph.lines.get(leg.from)!.find((l) => l.id === leg.line)!
    const index = graph.indices.get(line)!.get(leg.from)!
    const size = line.stops.length
    for (let j = 1; j <= leg.steps; j++) path.push(line.stops[(index + j * c.direction! + size) % size])
    legs.push(leg)
    transfer += leg.transfer
  }
  return { to: cursor.at, line: cursor.line, path, legs, transfer, cost: cursor.spent }
}
// Expand whole, uninterrupted runs. A zero-cost third stop is never sold as a
// free first step. The frontier distinguishes arrival lines and unused passes.
function explore(
  map: BoardMap,
  from: string,
  current: string | null,
  rules: Travel,
  limit = Infinity,
  actor?: Player,
  known: Player[] = [],
  target?: string,
  checkpoints?: string[],
  via?: string,
  policy?: AdvicePolicy,
) {
  const graph = network(map),
    finite = Number.isFinite(limit)
  const validate = policy?.validateAt
  const avoid = policy?.avoid
  const queue: Cursor[] = [{ at: from, line: current, spent: 0, passes: rules.passes ?? 0, depth: 0 }]
  const choices = new Map<string, Cursor>(),
    frontier = new Map<string, Cursor>()
  const occupied = new Map(known.filter((u) => u.id !== actor?.id).map((p) => [p.station, p.side]))
  const cheaper = (a: Cursor, b?: Cursor) =>
    !b || a.spent < b.spent || (a.spent === b.spent && a.depth < b.depth)
  // A longer itinerary through a validator is a legal alternative to a
  // direct trip with the very same departure and arrival lines.
  const key = (v: Cursor) =>
    v.at +
    '|' +
    v.line +
    '|' +
    v.passes +
    (finite ? '|' + v.first : '') +
    (v.stamp ? '|ticket' : '') +
    (v.passed ? '|via' : '')
  let ceiling = limit
  for (let k = 0; k < queue.length; k++) {
    const u = queue[k]
    if (u.spent >= ceiling || (u.prev && frontier.get(key(u)) !== u)) continue
    for (const line of graph.lines.get(u.at) ?? []) {
      // A preview can span several turns. After validating on a short
      // branch it can be necessary to ride back on a later turn.
      if (u.prev && u.line === line.id && !(validate?.has(u.at) && u.stamp && !u.prev.stamp)) continue
      if (rules.direct && u.line && !sameLine(u.line, line.id)) continue
      const base = changeFare(map, u.at, u.line, line.id, rules.modifier)
      const charge = afterDiscounts(base, rules, !u.prev)
      const apply = charge > 0 && u.passes > 0
      const fee = apply ? 0 : charge,
        passes = u.passes - Number(apply)
      const first = u.first ?? baseLine(line.id)
      const before = u.spent + fee
      if (before > ceiling) continue
      if (
        finite &&
        !via &&
        !u.prev &&
        current &&
        !sameLine(current, line.id) &&
        line.service !== 'walk' &&
        line.service !== 'shuttle'
      ) {
        // Merge identical branch fares, but keep a choice of local and airport service.
        choices.set('switch|' + first + '|' + (line.service ?? 'urban'), {
          at: from,
          line: line.id,
          spent: fee,
          passes,
          first,
          depth: 1,
          prev: u,
          leg: { from, to: from, line: line.id, steps: 0, transfer: fee, ride: 0 },
        })
      }
      if (before >= ceiling) continue
      const origin = graph.indices.get(line)!.get(u.at)!,
        size = line.stops.length
      for (const direction of [-1, 1]) {
        let stamp = u.stamp,
          passed = u.passed
        for (let steps = 1; steps < size; steps++) {
          const i = origin + steps * direction
          if (!line.loop && (i < 0 || i >= size)) break
          const at = line.stops[(i + size) % size]
          const ride = segmentFare(line, steps, rules)
          const spent = before + ride
          if (spent > ceiling || (at === from && !(validate && stamp)) || avoid?.has(at)) break
          if (checkpoints?.includes(at) || validate?.has(at)) stamp = true
          if (via && at === via) passed = true
          const there = occupied.get(at)
          const opposing = there !== undefined && there !== actor?.side
          if (opposing && actor?.side === 'runner') break
          const hub = graph.lines.get(at)!.length > 1 || validate?.has(at)
          if (finite || hub || !target || at === target) {
            const v: Cursor = {
              at,
              line: line.id,
              spent,
              passes,
              prev: u,
              depth: u.depth + 1,
              first,
              direction,
              stamp,
              passed,
              leg: { line: line.id, from: u.at, to: at, steps, transfer: fee, ride },
            }
            if ((!there || opposing) && (!via || (passed && at !== via)) && (!validate || stamp)) {
              const out = finite
                ? at +
                  '|' +
                  baseLine(line.id) +
                  '|' +
                  first +
                  (line.loop ? '|' + direction : '') +
                  (stamp ? '|ticket' : '')
                : at
              if (
                cheaper(v, choices.get(out)) ||
                (line.id === current && spent === choices.get(out)?.spent && v.depth === 1)
              )
                choices.set(out, v)
              if (target === at) ceiling = spent
            }
            if (hub && !opposing && spent < ceiling) {
              const group = key(v)
              if (cheaper(v, frontier.get(group))) {
                frontier.set(group, v)
                queue.push(v)
              }
            }
          }
          if (opposing) break
        }
      }
    }
  }
  return choices
}

export function legalRoutes(s: GameState, visible: Player[], via?: string) {
  if (s.phase !== 'move') return []
  const p = s.players[s.turn]
  const rules = travelRules(s, p)
  const wait: Move = { to: p.station, line: p.line, path: [], legs: [], cost: 0, transfer: 0 }
  const deposit = depositOnHold(s, p, rules)
  if (deposit > 0) wait.deposit = wait.cost = deposit
  const choices = explore(
    s.map,
    p.station,
    p.line,
    rules,
    s.points,
    p,
    visible,
    undefined,
    p.side === 'runner' && !p.ticket && s.ops.checkpoints.length ? s.ops.checkpoints : undefined,
    via,
  )
  const options: Move[] = []
  for (const cursor of choices.values()) {
    const move = trace(cursor, s.map)
    // A multi-line detour that loops back on itself is never useful.
    if (move.legs.length > 1 && new Set(move.path).size !== move.path.length) continue
    if (via) move.via = via
    options.push(move)
  }
  options.sort((a, b) => a.cost - b.cost || a.legs.length - b.legs.length)
  return via ? options : [wait, ...options]
}

function journey(map: BoardMap, from: string, cursor?: Cursor): Journey | null {
  if (!cursor) return null
  const m = trace(cursor, map)
  return { cost: m.cost, legs: m.legs, stops: [from, ...m.path] }
}
// A preview may avoid publicly visible blockers or require a checkpoint.
// These constraints never change the legal move list, sensor or ticket state.
export interface AdvicePolicy {
  avoid?: ReadonlySet<string>
  validateAt?: ReadonlySet<string>
  prepaid?: number
}
function previews(
  map: BoardMap,
  from: string,
  current: string | null,
  modifier: number,
  policy?: AdvicePolicy,
  to?: string,
) {
  return explore(
    map,
    from,
    current,
    { modifier, prepaid: policy?.prepaid },
    Infinity,
    undefined,
    [],
    to,
    undefined,
    undefined,
    policy,
  )
}
export function plan(
  map: BoardMap,
  from: string,
  current: string | null,
  to: string,
  modifier: number,
  policy?: AdvicePolicy,
) {
  if (!map.stations[from] || !map.stations[to] || (from === to && !policy?.validateAt)) return null
  return journey(map, from, previews(map, from, current, modifier, policy, to).get(to))
}
export function destinations(
  map: BoardMap,
  from: string,
  current: string | null,
  targets: string[],
  modifier: number,
  policy?: AdvicePolicy,
) {
  const results = previews(map, from, current, modifier, policy)
  return targets
    .map((to) => ({ to, trip: journey(map, from, results.get(to)) }))
    .sort((a, b) => (a.trip?.cost ?? Infinity) - (b.trip?.cost ?? Infinity))
}
export function hasChange(s: GameState) {
  if (s.mods.direct) return false
  const p = s.players[s.turn]
  if ((network(s.map).lines.get(p.station) ?? []).some((l) => transferCost(s, p, l.id) > 0)) return true
  const rules = travelRules(s, p)
  // Transfers on later legs are also eligible for the pass.
  return legalRoutes(
    { ...s, mods: { ...s.mods, pass: (s.mods.pass ?? 0) + 1 } },
    s.players.filter(
      (x) => (x.side === p.side || x.side === 'hunter' || x.revealed) && !x.captured && !x.escaped,
    ),
  ).some((m) => {
    let free = rules.passes ?? 0
    return m.legs.some((leg, i) => {
      const prev = i ? m.legs[i - 1].line : p.line
      const raw = changeFare(s.map, leg.from, prev, leg.line, rules.modifier)
      return afterDiscounts(raw, rules, i === 0) > 0 && free-- <= 0
    })
  })
}
export function matchMove(a: Move, b: Move) {
  return (
    a.to === b.to &&
    a.line === b.line &&
    a.path.length === b.path.length &&
    a.path.every((n, i) => n === b.path[i]) &&
    a.legs.length === b.legs?.length &&
    a.legs.every((l, i) => l.line === b.legs[i].line && l.to === b.legs[i].to)
  )
}

// Public timetable estimates use only station, line and board-wide fares.
// No private cards, search results or random state participate in the estimate.
export function publicFares(
  map: BoardMap,
  from: string,
  current: string | null,
  modifier: number,
  limit: number,
  rules?: Travel,
) {
  const prices = new Map<string, number>([[from, 0]])
  for (const v of explore(map, from, current, rules ?? { modifier }, limit).values()) {
    if (v.spent < (prices.get(v.at) ?? Infinity)) prices.set(v.at, v.spent)
  }
  return prices
}

// Hypothetical journeys for inference. The inputs are entirely public and
// there's no player/collision query. Preserve validation detours and the
// arrival platform when advancing a runner hypothesis.
export function publicJourneys(
  map: BoardMap,
  from: string,
  current: string | null,
  limit: number,
  rules: Travel,
  checkpoints: string[],
) {
  const routes = explore(map, from, current, rules, limit, undefined, [], undefined, checkpoints)
  const list: Move[] = [{ to: from, line: current, path: [], legs: [], cost: 0, transfer: 0 }]
  for (const cursor of routes.values()) {
    const m = trace(cursor, map)
    if (m.legs.length <= 1 || new Set(m.path).size === m.path.length) list.push(m)
  }
  return list
}
