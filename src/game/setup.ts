import type { BoardMap, Settings } from './types'
import { bearing, distance, distances, network, rideFare } from './rail'
import { random, shuffled } from './random'

type Seed = { seed: number }
type Location = { station: string; sector: number; range: number; hub: boolean }
type Pool = { exits: Location[]; hunters: Location[] }
const pools = new WeakMap<BoardMap, Pool>()
const sectorDistance = (a: number, b: number) => Math.min(Math.abs(a - b), 8 - Math.abs(a - b))

function locations(map: BoardMap): Pool {
  const prior = pools.get(map)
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
  const { min, max } = map.deployment ?? { min: 4, max: 10 }
  const hunters = Object.keys(map.stations)
    .filter(
      (s) =>
        fromAny.every((d) => d.get(s)! >= min - 1) && fromCenter.get(s)! >= min && fromCenter.get(s)! <= max,
    )
    .map(info)
  const pool = { exits: map.exits.map(info), hunters }
  pools.set(map, pool)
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

function spread(map: BoardMap, stream: Seed, pool: Location[], count: number, forHunters = false) {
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
      // Prioritize four bearings, then allow a densely served sector to recur.
      // A soft preference after that gives even a lone terminus in one
      // direction games off and avoids a permanently open shortcut.
      const sectorScore = !chosen.length
        ? -sectorDistance(spot.sector, facing)
        : diff < 1
          ? 0
          : forHunters
            ? 4 + diff
            : chosen.length < 4
              ? 22 + diff
              : 1.2 + diff * 0.5
      const spacing =
        separation < 3 ? (forHunters ? -12 : -3) : Math.min(7, separation) * (forHunters ? 0.55 : 0.34)
      const preference = forHunters
        ? (spot.hub ? 2.8 : 0) - Math.abs(spot.range - (map.deployment!.min + map.deployment!.max) / 2) * 0.35
        : 0
      const score = sectorScore + spacing + preference + random(stream, 10000) / (forHunters ? 2600 : 1320)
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
  if (!map.deployment)
    return {
      runners: map.runnerStarts.slice(0, settings.runners),
      hunters: map.hunterStarts.slice(0, settings.hunters),
      exits: map.exits.slice(),
    }
  const rng = { seed: (seed ^ 0x4c09fac3) >>> 0 }
  const pool = locations(map)
  const runners = shuffled(rng, map.runnerStarts).slice(0, settings.runners)
  const count = Math.min(pool.exits.length, Math.max(settings.gates, settings.runners + settings.hunters + 1))
  const exits = spread(map, rng, pool.exits, count)
  const hunters = spread(
    map,
    rng,
    pool.hunters.filter((h) => !exits.includes(h.station)),
    settings.hunters,
    true,
  )
  if (hunters.length !== settings.hunters || exits.length <= settings.hunters + settings.runners - 1)
    throw Error(map.name + ' 缺少分散的出生站或撤离点')
  return { runners, hunters, exits }
}
