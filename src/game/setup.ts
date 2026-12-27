import type { BoardMap, Settings, DeploymentZone } from './types'
import { bearing, distance, distances, network, rideFare } from './rail'
import { random, shuffled } from './random'

type Seed = { seed: number }
type Location = { station: string; sector: number; range: number; hub: boolean }
type Pool = { exits: Location[]; hunters: Location[] }
const pools = new WeakMap<BoardMap, Map<DeploymentZone, Pool>>()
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
function locations(map: BoardMap, area: DeploymentZone): Pool {
  const byZone = pools.get(map) ?? new Map<DeploymentZone, Pool>()
  pools.set(map, byZone)
  const prior = byZone.get(area)
  if (prior) return prior
  const center = map.runnerStarts[0],
    g = network(map)
  const fromCenter = distances(map, center)
  const fromAny = map.runnerStarts.map((n) => distances(map, n))
  const info = (station: string): Location => ({
    station,
    sector: bearing(map, center, station),
    range: fromCenter.get(station) ?? Infinity,
    hub: g.hubs.has(station),
  })
  const { min, max } = area
  // Test both direct runs and one free transfer. Marks are computed from
  // all permitted starts before any are drawn, so deployment leaks no spawn.
  const quick = new Set<string>()
  function zone(from: string, points: number, canSwitch: boolean) {
    for (const line of g.lines.get(from) ?? []) {
      const start = g.indices.get(line)!.get(from)!
      for (const [i, n] of line.stops.entries()) {
        const gap = Math.abs(i - start)
        if (!gap) continue
        const cost = rideFare(line.service, line.loop ? Math.min(gap, line.stops.length - gap) : gap)
        if (cost > points) continue
        quick.add(n)
        if (canSwitch && cost < points && g.hubs.has(n)) zone(n, points - cost, false)
      }
    }
  }
  for (const start of map.runnerStarts) zone(start, area.buffer ?? 4, true)
  const hunters = Object.keys(map.stations)
    .filter(
      (s) =>
        !quick.has(s) &&
        fromAny.every((d) => d.get(s)! >= min - 1) &&
        fromCenter.get(s)! >= min &&
        fromCenter.get(s)! <= max,
    )
    .map(info)
  const pool = { exits: includeNear(map.exits, area).map(info), hunters }
  byZone.set(area, pool)
  return pool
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
export function deployment(map: BoardMap, settings: Settings, seed: number) {
  const area = deploymentZone(map, settings)
  if (!area)
    return {
      runners: map.runnerStarts.slice(0, settings.runners),
      hunters: map.hunterStarts.slice(0, settings.hunters),
      exits: map.exits.slice(),
    }
  const rng = { seed: (seed ^ 0x4c09fac3) >>> 0 }
  const pool = locations(map, area)
  const runners = shuffled(rng, map.runnerStarts).slice(0, settings.runners)
  const count = Math.min(pool.exits.length, Math.max(settings.gates, settings.runners + settings.hunters + 1))
  const exits = drawGates(map, { seed: (seed ^ 0x58b45991) >>> 0 }, pool.exits, count, area.near)
  const hunters = spreadHunters(
    map,
    area,
    rng,
    pool.hunters.filter((h) => !exits.includes(h.station)),
    settings.hunters,
  )
  if (hunters.length !== settings.hunters || exits.length <= settings.hunters + settings.runners - 1)
    throw Error(map.name + ' 缺少分散的出生站或撤离点')
  return { runners, hunters, exits }
}
