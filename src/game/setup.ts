import type { BoardMap, Settings, DeploymentZone } from './types'
import { bearing, distance, distances, network, rideFare } from './rail'
import { random, shuffled } from './random'

type Seed = { seed: number }
type Location = { station: string; sector: number; range: number; hub: boolean }
const sectorDistance = (a: number, b: number) => Math.min(Math.abs(a - b), 8 - Math.abs(a - b))

export function deploymentZone(map: BoardMap, settings: Pick<Settings, 'runners' | 'hunters'>) {
  const size = settings.runners + 'v' + settings.hunters
  return (map.mode === 'full' ? map.teamZones?.[size] : undefined) ?? map.deployment
}
function includeNear(exits: string[], area?: DeploymentZone) {
  return area?.near ? [...new Set([...exits, ...area.near.pool])] : exits
}
// With explicit settings this is the current draw's pool. Topology tables
// use the union so switching team sizes can reuse station paths.
export function eligibleExits(map: BoardMap, settings?: Pick<Settings, 'runners' | 'hunters'>) {
  if (settings) return includeNear(map.exits, deploymentZone(map, settings))
  if (map.mode !== 'full' || !map.teamZones) return includeNear(map.exits, map.deployment)
  return Object.values(map.teamZones).reduce<string[]>(
    (list, area) => includeNear(list, area),
    includeNear(map.exits, map.deployment),
  )
}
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
function gaps(map: BoardMap, origins: string[]) {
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
  gap: number
}

function contactSites(map: BoardMap, settings: Settings, seed: number, starts: string[], exits: string[]) {
  const stream = { seed: (seed ^ 0x1680ad23) >>> 0 }
  const near = gaps(map, starts),
    gate = gaps(map, exits)
  const spots = Object.keys(map.stations)
  const count = Math.min(18, Math.max(12, settings.hunters + 7, Math.round(spots.length / 28)))
  const excluded = new Set(eligibleExits(map, settings))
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

export function opening(map: BoardMap, settings: Settings, seed: number): Opening {
  const area = deploymentZone(map, settings)
  if (!area)
    return {
      runners: map.runnerStarts.slice(),
      hunters: map.hunterStarts.slice(),
      exits: map.exits.slice(),
      meetings: [],
      gap: 0,
    }
  const count = Math.min(
    eligibleExits(map, settings).length,
    Math.max(settings.gates, settings.runners + settings.hunters + 1),
  )
  const exits = drawGates(
    map,
    { seed: (seed ^ 0x58b45991) >>> 0 },
    eligibleExits(map, settings).map((n) => location(map, n)),
    count,
    area.near,
  )
  const gate = gaps(map, exits)
  const centers = gaps(map, map.runnerStarts)
  const core = distances(map, map.runnerStarts[0])
  const spots = Object.keys(map.stations)
  const rng = { seed: (seed ^ 0xa15a83c2) >>> 0 }
  const target = Math.min(36, Math.max(24, Math.round(spots.length / 13)))
  const candidates = shuffled(rng, spots)
    .filter((n) => gate(n) >= 5 && core.get(n)! <= Math.max(6, area.min - 1))
    .sort((a, b) => centers(a) - centers(b) || core.get(a)! - core.get(b)!)
  const runners = candidates.slice(0, target)
  const { meetings, gap } =
    settings.contacts === 0 ? { meetings: [], gap: 0 } : contactSites(map, settings, seed, runners, exits)
  const near = gaps(map, runners)
  const size = Math.min(108, Math.max(60, Math.round(spots.length / 3)))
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
  for (const start of runners) reach(start, area.buffer ?? 4, true)
  const possible = shuffled(rng, spots).filter(
    (n) => !quick.has(n) && !meetings.includes(n) && gate(n) >= 3 && near(n) >= 4 && core.get(n)! >= area.min,
  )
  const hunters = possible
    .sort((a, b) => Math.max(0, core.get(a)! - area.max) - Math.max(0, core.get(b)! - area.max))
    .slice(0, size)
  if (
    hunters.length < settings.hunters ||
    runners.length < settings.runners ||
    exits.length <= settings.hunters + settings.runners
  )
    throw Error(map.name + ' 缺少安全出生站或撤离点')
  return { runners, hunters, exits, meetings, gap }
}

export function checkPositions(options: Opening, settings: Settings, picked: Positions) {
  for (const team of ['runners', 'hunters'] as const) {
    const list = picked[team]
    if (
      !Array.isArray(list) ||
      list.length !== settings[team] ||
      new Set(list).size !== list.length ||
      list.some((n) => !options[team].includes(n))
    )
      throw new RangeError('只能选择本方候选站，每个站限一人')
  }
}

// The eligible gate list is built from actual line ends, not arbitrary
// peripheral stops. Short branches and downtown termini are discarded first.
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
  const byDistance = all.filter((n) => gap(n) >= 6 && !short.has(n)).sort((a, b) => gap(b) - gap(a))
  const threshold = Math.min(9, gap(byDistance[15] ?? byDistance.at(-1)!))
  return byDistance.filter((n) => gap(n) >= threshold)
}

// Rejection sampling keeps a lone endpoint in a sparse sector from being
// selected every game. Prefer sets spanning four bearings, with few pairs
// closer than three stops. Bound the work even on a tightly constrained map.
function drawGates(
  map: BoardMap,
  stream: Seed,
  pool: Location[],
  count: number,
  near?: DeploymentZone['near'],
) {
  let fixed: Location[] = []
  if (near && near.count <= count && count - near.count < pool.length - near.pool.length) {
    const options = pool.filter((s) => near.pool.includes(s.station))
    fixed = shuffled(stream, options).slice(0, near.count)
    pool = pool.filter((s) => !options.includes(s))
  }
  const target = Math.min(4, count, new Set([...fixed, ...pool].map((g) => g.sector)).size)
  let best: Location[] = []
  let penalty = Infinity
  for (let attempt = 0; attempt < 16; attempt++) {
    const candidates = shuffled(stream, pool).slice(0, count - fixed.length)
    const options = fixed.length ? [...fixed, ...candidates] : candidates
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
    best.push(...fixed)
    const retry = shuffled(stream, pool)
    for (const spot of retry) {
      if (best.length === target) break
      if (!best.some((g) => g.sector === spot.sector)) best.push(spot)
    }
    best.push(...retry.filter((x) => !best.includes(x)).slice(0, count - best.length))
  }
  return best.map((g) => g.station)
}
function spreadHunters(map: BoardMap, area: DeploymentZone, stream: Seed, pool: Location[], count: number) {
  const remaining = pool.slice()
  const chosen: Location[] = []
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
  return chosen.map((p) => p.station)
}
export function deployment(
  map: BoardMap,
  settings: Settings,
  seed: number,
  chosen?: Positions,
  privateSeed = seed,
) {
  const o = opening(map, settings, seed)
  const area = deploymentZone(map, settings)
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
