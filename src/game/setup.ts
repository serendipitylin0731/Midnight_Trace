import { requiredGates, teamOptions } from '../teamSizes'
import { drawCheckpoints } from './operations'
import type { BoardMap, Settings, DeploymentZone, Side } from './types'
import { baseLine, bearing, bearingNames, distance, distances, network, rideFare } from './rail'
import { routeField } from './strategy/railCost'
import { random, shuffled } from './random'
import { reachFor } from './sight'

type Seed = { seed: number }
type Location = { station: string; sector: number; range: number; hub: boolean }
const sectorDistance = (a: number, b: number) => Math.min(Math.abs(a - b), 8 - Math.abs(a - b))

function location(map: BoardMap, station: string): Location {
  const center = map.runnerStarts[0]
  return {
    station,
    sector: bearing(map, center, station),
    range: distance(map, center, station),
    hub: network(map).hubs.has(station),
  }
}

// A multi-source search keeps independent, public deployment zones inexpensive.
// In particular it never depends on which stations an opponent selected.
function gaps(map: BoardMap, origins: readonly string[]) {
  const next = network(map).adjacent
  const depth = new Map(origins.map((n) => [n, 0]))
  const queue = origins.slice()
  for (let i = 0; i < queue.length; i++) {
    const from = queue[i]
    for (const n of next.get(from) ?? []) {
      if (depth.has(n)) continue
      depth.set(n, depth.get(from)! + 1)
      queue.push(n)
    }
  }
  return (n: string) => depth.get(n) ?? Infinity
}

export interface Positions {
  runners: string[]
  hunters: string[]
}
export interface Opening extends Positions {
  exits: string[]
  meetings: string[]
  checkpoints: string[]
  gap: number
}

function contactSites(map: BoardMap, settings: Settings, seed: number, starts: string[], exits: string[]) {
  const stream = { seed: (seed ^ 0x1680ad23) >>> 0 }
  const near = gaps(map, starts),
    gate = gaps(map, exits)
  const spots = Object.keys(map.stations)
  const count =
    map.compact?.meetings ??
    Math.min(18, Math.max(12, map.settings.hunters + 7, Math.round(spots.length / 28)))
  const excluded = new Set(map.exits)
  const options = shuffled(stream, spots)
    .filter((n) => !excluded.has(n) && near(n) >= 2 && gate(n) >= 3)
    .map((n) => ({
      ...location(map, n),
      priority:
        Number(network(map).hubs.has(n)) * 3 +
        Math.min(5, near(n)) +
        Math.min(5, gate(n)) -
        Math.abs(near(n) - 7) * 0.8 +
        random(stream, 600) / 100,
    }))
    .sort((a, b) => b.priority - a.priority)
  const chosen: string[] = []
  const sectors = new Set<number>()
  for (const dist of [5, 4, 3, 2, 1])
    for (const spot of options) {
      if (chosen.length >= count) break
      if (dist === 5 && sectors.has(spot.sector)) continue
      if (chosen.every((t) => distance(map, t, spot.station) >= dist)) {
        chosen.push(spot.station)
        sectors.add(spot.sector)
      }
    }
  // Every first stop must have several possible onward contacts, including on
  // the long, narrow coastal networks. The two visits are personal, never spent.
  const minimum = Math.min(14, Math.max(8, 7 + settings.runnerDie))
  let gap = minimum
  while (
    gap > 1 &&
    chosen.some(
      (n) => chosen.filter((m) => distance(map, n, m) >= gap).length < Math.min(5, chosen.length - 1),
    )
  )
    gap--
  if (chosen.length < 2) throw Error('没有连通的联络站')
  return { meetings: chosen, gap }
}

// Reserve room for several directions, then fill the other slots at random.
// Even a station in a sparse direction can be absent from the next draw.
function sampleStarts(map: BoardMap, stream: Seed, pool: string[], count: number) {
  const draw = shuffled(stream, pool)
  const selected = new Set<string>()
  const directions = new Set<number>()
  for (const n of draw) {
    const sector = bearing(map, map.runnerStarts[0], n)
    if (directions.has(sector)) continue
    directions.add(sector)
    selected.add(n)
    if (selected.size >= Math.min(4, Math.ceil(count / 2))) break
  }
  for (const n of draw) {
    if (selected.size >= count) break
    selected.add(n)
  }
  return [...selected]
}

export function opening(map: BoardMap, settings: Settings, seed: number): Opening {
  const area = map.deployment
  if (!area)
    return {
      runners: map.runnerStarts.slice(),
      hunters: map.hunterStarts.slice(),
      exits: map.exits.slice(),
      meetings: [],
      checkpoints: drawCheckpoints({ map, settings, seed, exits: map.exits, meetings: [] }),
      gap: 0,
    }
  const count = Math.min(
    map.exits.length,
    Math.max(settings.gates, requiredGates(map, settings.runners, settings.hunters)),
  )
  const exits = drawGates(
    map,
    { seed: (seed ^ 0x58b45991) >>> 0 },
    map.exits.map((n) => location(map, n)),
    count,
  )
  const gate = gaps(map, exits)
  const centers = gaps(map, map.runnerStarts)
  const core = distances(map, map.runnerStarts[0])
  const spots = Object.keys(map.stations)
  const rng = { seed: (seed ^ 0xa15a83c2) >>> 0 }
  const target = map.compact?.starts ?? Math.min(18, Math.max(12, Math.round(spots.length / 26)))
  const candidates = shuffled(rng, spots)
    .filter((n) => gate(n) >= 5 && core.get(n)! < area.min)
    .sort((a, b) => centers(a) - centers(b) || core.get(a)! - core.get(b)!)
  const central = candidates.slice(0, map.compact ? target + 3 : target * 2)
  const { meetings, gap } =
    settings.contacts === 0 ? { meetings: [], gap: 0 } : contactSites(map, settings, seed, central, exits)
  const checkpoints = drawCheckpoints({ map, settings, seed, exits, meetings })
  const blocked = new Set([...meetings, ...checkpoints, ...exits])
  const eligible = central.filter((n) => !blocked.has(n))
  const outer = spots.filter((n) => {
    const range = core.get(n)!
    return range >= area.min && range <= area.max && gate(n) >= 3 && !blocked.has(n)
  })
  // Discounted rides (including a single free transfer) can cross the
  // nominal ring. Test every possible center, never a secret spawn.
  const quick = new Set<string>()
  const g = network(map)
  function reach(from: string, points: number, change: boolean) {
    for (const line of g.lines.get(from) ?? []) {
      const start = g.indices.get(line)!.get(from)!
      for (const [i, n] of line.stops.entries()) {
        const delta = Math.abs(i - start)
        if (!delta) continue
        const cost = rideFare(line.service, line.loop ? Math.min(delta, line.stops.length - delta) : delta)
        if (cost > points) continue
        quick.add(n)
        if (change && cost < points && g.hubs.has(n)) reach(n, points - cost, false)
      }
    }
  }
  const maxTeam = Math.max(...teamOptions(map).map((team) => team.hunters))
  let runners: string[] = []
  let possible: string[] = []
  // On narrow boards a central draw can block a whole branch. Redraw the
  // public options before either team sees them, keeping the safety gap.
  for (let attempt = 0; attempt < 8 && possible.length < maxTeam + 2; attempt++) {
    const picks = sampleStarts(map, rng, eligible, target)
    const near = gaps(map, picks)
    quick.clear()
    for (const start of new Set([...map.runnerStarts, ...picks])) reach(start, area.buffer ?? 4, true)
    const safe = outer.filter((n) => !quick.has(n) && near(n) >= (area.minGap ?? 4))
    if (safe.length > possible.length) {
      runners = picks
      possible = safe
    }
  }
  const size = map.compact ? map.compact.hunters * 2 : Math.min(18, target + 3)
  const limit = Math.min(size, Math.max(maxTeam + 1, Math.floor(possible.length * 0.7)))
  const hunters = sampleStarts(map, rng, possible, limit)
  if (
    hunters.length < settings.hunters ||
    runners.length < settings.runners ||
    exits.length < requiredGates(map, settings.runners, settings.hunters)
  )
    throw Error(map.title + ' 缺少安全出生站或撤离点')
  return { runners, hunters, exits, meetings, checkpoints, gap }
}

export function checkPositions(options: Opening, settings: Settings, picked: Positions) {
  const blocked = new Set([...options.meetings, ...options.checkpoints, ...options.exits])
  for (const team of ['runners', 'hunters'] as const) {
    const list = picked[team]
    if (
      !Array.isArray(list) ||
      list.length !== settings[team] ||
      new Set(list).size !== list.length ||
      list.some((n) => blocked.has(n) || !options[team].includes(n))
    )
      throw new RangeError('只能选择本方候选站，每个站限一人')
  }
}

// Distance thresholds use all line ends, so excluding a junction never
// promotes a nearer stop just to refill the draw.
export function termini(map: BoardMap) {
  const all = [
    ...new Set(
      map.lines
        .filter((l) => !l.loop && l.service !== 'walk' && l.service !== 'shuttle')
        .flatMap((l) => [l.stops[0], l.stops.at(-1)!]),
    ),
  ]
  const ranges = map.runnerStarts.map((n) => distances(map, n))
  const gap = (s: string) => Math.min(...ranges.map((d) => d.get(s) ?? 0))
  // A fast service can make a visually distant terminus an opening escape.
  const short = new Set<string>()
  for (const line of map.lines) {
    if (line.loop) continue
    for (const origin of map.runnerStarts) {
      const i = line.stops.indexOf(origin)
      if (i < 0) continue
      for (let j = 0; j < line.stops.length; j++)
        if (rideFare(line.service, Math.abs(i - j)) < 5) short.add(line.stops[j])
    }
  }
  const byDistance = all
    .filter((n) => gap(n) >= (map.compact ? 5 : 6) && !short.has(n))
    .sort((a, b) => gap(b) - gap(a))
  const threshold = Math.min(9, gap(byDistance[15] ?? byDistance.at(-1)!))
  // A service may end where another starts or runs through. Count distinct
  // neighbours, so routes sharing a final stretch can still have a common
  // dead end. A walk or shuttle can also provide an onward connection.
  const { adjacent } = network(map)
  return byDistance.filter((n) => gap(n) >= threshold && adjacent.get(n)?.size === 1)
}

// Rejection sampling keeps a lone endpoint in a sparse sector from being
// selected every game. Prefer sets spanning four bearings, with few pairs
// closer than three stops. Bound the work even on a tightly constrained map.
function drawGates(map: BoardMap, stream: Seed, pool: Location[], count: number) {
  const target = Math.min(4, count, new Set(pool.map((g) => g.sector)).size)
  let best: Location[] = []
  let penalty = Infinity
  for (let attempt = 0; attempt < 16; attempt++) {
    const options = shuffled(stream, pool).slice(0, count)
    if (new Set(options.map((g) => g.sector)).size < target) continue
    // In a dense draw, rejecting close pairs would make isolated ends
    // virtually permanent. Keep angular coverage and let all pairs compete.
    if (count * 4 > pool.length * 3) return options.map((g) => g.station)
    let closePairs = 0
    for (let i = 0; i < count; i++)
      for (let j = 0; j < i; j++) {
        if (distance(map, options[i].station, options[j].station) < 3) closePairs++
      }
    if (closePairs < penalty) {
      best = options
      penalty = closePairs
    }
    if (closePairs <= Math.floor(count / 6)) break
  }
  if (!best.length) {
    const retry = shuffled(stream, pool)
    for (const spot of retry) {
      if (best.length === target) break
      if (!best.some((g) => g.sector === spot.sector)) best.push(spot)
    }
    best.push(...retry.filter((x) => !best.includes(x)).slice(0, count - best.length))
  }
  return best.map((g) => g.station)
}
function spreadHunters(
  map: BoardMap,
  area: DeploymentZone,
  stream: Seed,
  pool: Location[],
  count: number,
  locked: Location[] = [],
) {
  const remaining = pool.slice()
  const chosen = locked.slice()
  const facing = random(stream, 8)
  while (chosen.length < count && remaining.length) {
    let index = 0,
      best = -Infinity
    for (const [i, spot] of remaining.entries()) {
      let diff = 4,
        separation = 8
      for (const prior of chosen) {
        diff = Math.min(diff, sectorDistance(spot.sector, prior.sector))
        separation = Math.min(separation, distance(map, prior.station, spot.station))
      }
      const sectorScore = !chosen.length ? -sectorDistance(spot.sector, facing) : diff < 1 ? 0 : 4 + diff
      const spacing = separation < 3 ? -12 : Math.min(7, separation) * 0.55
      const preference = (spot.hub ? 2.8 : 0) - Math.abs(spot.range - (area.min + area.max) / 2) * 0.35
      const score = sectorScore + spacing + preference + random(stream, 10000) / 2600
      if (score > best) {
        best = score
        index = i
      }
    }
    chosen.push(remaining.splice(index, 1)[0])
  }
  return chosen.slice(locked.length).map((p) => p.station)
}

export type StartGoals = {
  meetings: readonly string[]
  exits: readonly string[]
  checkpoints?: readonly string[]
}

// Use distances from public objectives and allies so the cache grows with
// the number of targets, not every candidate on a large network.
export function rankStarts(
  map: BoardMap,
  side: Side,
  options: readonly string[],
  locked: readonly string[],
  goals: StartGoals,
  role?: string,
) {
  const allies = locked.filter(Boolean)
  const graph = network(map)
  const hunter = side === 'hunter'
  const center = map.runnerStarts[0]
  const coveredSectors = allies.map((at) => bearing(map, center, at))
  const field = routeField({ map, settings: map.settings }, side)
  const { sight, cast } = reachFor(role ?? (hunter ? 'hound' : 'swift'), map)
  const gate = gaps(map, goals.exits)
  const objectives = [...goals.meetings, ...(goals.checkpoints ?? [])]
  const targets = (objectives.length ? objectives : goals.exits).map((at) => ({
    at,
    routes: field([{ at }]),
    kind: goals.meetings.includes(at) ? '联络' : goals.checkpoints?.includes(at) ? '验票' : '出口',
    covered: Math.min(...allies.map((n) => distance(map, at, n))),
    onward: goals.exits.length ? gate(at) : 0,
  }))
  return options
    .filter((station) => !allies.includes(station))
    .map((station) => {
      const lines = graph.lines.get(station) ?? []
      const hub = graph.hubs.has(station)
      const spacing = Math.min(...allies.map((n) => distance(map, n, station)))
      const sector = bearing(map, center, station)
      const arc = Math.min(...coveredSectors.map((a) => sectorDistance(a, sector)))
      const exit = goals.exits.length ? gate(station) : 0
      // Prefer an uninterrupted ride, including express and ring discounts.
      const routes = targets
        .map(({ at, kind, covered, onward, routes }) => {
          const stops = distance(map, at, station)
          let direct = Infinity
          for (const line of lines) {
            const indices = graph.indices.get(line)!
            const end = indices.get(at)
            if (end === undefined) continue
            const steps = Math.abs(end - indices.get(station)!)
            direct = Math.min(
              direct,
              rideFare(line.service, line.loop ? Math.min(steps, line.stops.length - steps) : steps),
            )
          }
          const fare = Math.min(routes.cost(station), direct)
          // Hunters can cut the onward route from a contact to an exit. Give
          // priority to targets outside the reach of already deployed allies.
          const detour = Math.max(0, stops + exit - onward)
          const priority = hunter
            ? -fare +
              (stops <= sight ? 2 : stops <= cast ? 0.8 : 0) +
              3 / (1 + detour) -
              (covered <= stops ? 3 : 0)
            : -fare - onward * 0.4 - (covered <= stops ? 1 : 0)
          const target = at.length > 9 ? at.slice(0, 8) + '…' : at
          return { priority, hint: kind + target + (direct <= stops ? '直达' + direct + '点' : stops + '站') }
        })
        .sort((a, b) => b.priority - a.priority)
      const best = routes[0]
      const alternatives = routes
        .slice(1, 4)
        .reduce((bonus, r) => bonus + 1 / (1 + best.priority - r.priority), 0)
      const lineCount = new Set(lines.map((l) => baseLine(l.id))).size
      const junction = hub ? 0.8 + Math.min(4, lineCount) * 0.2 : 0
      const passive = (role === 'matrix' || role === 'bridge') && lineCount >= 3 ? 2 : 0
      const crowd = Math.max(0, (hunter ? 6 : 3) - spacing)
      const overlap = hunter ? (arc === 0 ? 4.2 : arc === 1 ? 1.35 : 0) : arc === 0 ? 0.8 : 0
      const value = (best?.priority ?? 0) + alternatives + junction + passive - crowd * 1.4 - overlap
      const hint = [
        bearingNames[sector] + '侧' + (hunter && allies.length ? (arc === 0 ? '已有布防' : '未布防') : ''),
        best?.hint,
        objectives.length && goals.exits.length ? '出口' + exit + '站' : '',
        hub ? '枢纽' : '',
        allies.length ? '队友' + spacing + '站' : '',
      ]
        .filter(Boolean)
        .join('·')
      return { station, value, hint, sector, spacing }
    })
    .sort((a, b) => b.value - a.value || (a.station < b.station ? -1 : a.station > b.station ? 1 : 0))
}

// Plan one side in isolation. Slots keep their original seat numbers even
// when humans and computers alternate, and only empty seats can be filled.
export function fillTeamStarts(
  map: BoardMap,
  side: Side,
  options: readonly string[],
  seats: readonly string[],
  privateSeed: number,
  goals?: StartGoals,
  roles?: readonly string[],
): string[] {
  const locked = seats.filter(Boolean)
  const free = options.filter((station) => !locked.includes(station))
  if (
    new Set(locked).size !== locked.length ||
    locked.some((n) => !options.includes(n)) ||
    free.length + locked.length < seats.length
  )
    throw new RangeError('只能选择本方候选站，每个站限一人')
  if (locked.length === seats.length) return seats.slice()
  if (goals) {
    return seats.map((station, i) => {
      if (station) return station
      const [best] = rankStarts(map, side, options, locked, goals, roles?.[i])
      locked.push(best.station)
      return best.station
    })
  }

  const stream = { seed: privateSeed }
  let picks: string[]
  if (side === 'hunter' && map.deployment) {
    picks = spreadHunters(
      map,
      map.deployment,
      stream,
      free.map((n) => location(map, n)),
      seats.length,
      locked.map((n) => location(map, n)),
    )
  } else {
    // Stagger departures on different platforms where the central zone permits it.
    const pool = shuffled(stream, free)
    picks = []
    while (picks.length + locked.length < seats.length) {
      const allies = [...locked, ...picks]
      const index = pool.findIndex((n) => allies.every((ally) => distance(map, ally, n) >= 3))
      picks.push(pool.splice(Math.max(0, index), 1)[0])
    }
  }
  let next = 0
  return seats.map((station) => station || picks[next++])
}
export function deployment(
  map: BoardMap,
  settings: Settings,
  seed: number,
  chosen?: Positions,
  privateSeed = seed,
) {
  const o = opening(map, settings, seed)
  const area = map.deployment
  if (chosen) {
    checkPositions(o, settings, chosen)
    return { ...o, runners: [...chosen.runners], hunters: [...chosen.hunters] }
  }
  if (!area)
    return {
      ...o,
      runners: o.runners.slice(0, settings.runners),
      hunters: o.hunters.slice(0, settings.hunters),
    }
  const rng = { seed: (privateSeed ^ 0x4c09fac3) >>> 0 }
  const runners = shuffled(rng, o.runners).slice(0, settings.runners)
  const hunters = spreadHunters(
    map,
    area,
    rng,
    o.hunters.map((n) => location(map, n)),
    settings.hunters,
  )
  return { ...o, runners, hunters }
}
