import { distance, distances, network } from './rail'
import { onBoard } from './score'
import type { BoardMap, GameState, Player } from './types'

// Distances count adjacent stops on the rail graph. A transfer does not add
// a stop. Fare discounts, dice and the size of a sweep do not extend vision.
// A hunter with wide passive coverage generally has a shorter projection.
const runnerSight: Record<string, number> = {
  swift: 2,
  guide: 3,
  lucky: 2,
  medic: 2,
  scout: 3,
  comet: 1,
  skater: 2,
  kite: 3,
  pilot: 1,
  ink: 2,
  bridge: 2,
  compass: 3,
  ferry: 2,
  amber: 2,
  lark: 1,
  mint: 2,
  dealer: 1,
  bandage: 3,
  swallow: 2,
  lamp: 3,
  clock: 2,
  moon: 2,
  rime: 1,
  crane: 2,
  tide: 3,
}
const hunterRanges: Record<string, [sight: number, cast: number]> = {
  hound: [2, 5],
  dispatch: [1, 7],
  ace: [2, 5],
  guard: [3, 3],
  radar: [1, 8],
  lynx: [2, 5],
  ram: [1, 6],
  vanguard: [1, 7],
  falcon: [2, 6],
  matrix: [2, 6],
  helm: [2, 5],
  sleeper: [3, 4],
  engineer: [1, 7],
  judge: [2, 5],
  fox: [2, 6],
  doctor: [1, 7],
  heart: [2, 5],
  bastion: [3, 3],
  copper: [3, 4],
  flame: [2, 5],
  outpost: [3, 4],
  infra: [2, 6],
  nova: [1, 8],
  sonar: [1, 8],
  lens: [2, 6],
}
export function reachFor(role: string, map?: BoardMap) {
  const profile = hunterRanges[role]
  const sight = profile?.[0] ?? runnerSight[role] ?? 1
  const cast = profile?.[1] ?? 0
  if (!map) return { sight, cast }
  // Keep a small map from being covered by one observer at its central hub.
  const compact = !!map.compact
  const scale = compact ? 0.65 : network(map).lines.size < 300 ? 0.85 : 1
  return {
    sight: (compact ? Math.min(2, sight) : sight) + (profile ? (map.recon?.sightBonus ?? 0) : 0),
    cast: Math.round(cast * scale),
  }
}
export function reachLabel(role: string, map?: BoardMap) {
  const { sight, cast } = reachFor(role, map)
  return '视野 ' + sight + ' 站' + (cast ? ' · 投放 ' + cast + ' 站' : '')
}
export function withinStops(map: BoardMap, station: string, radius: number): Map<string, number> {
  const result = new Map<string, number>()
  if (!Object.hasOwn(map.stations, station)) return result
  // distances is filled in BFS order by network(), nearest first.
  for (const [name, steps] of distances(map, station)) {
    if (steps > radius) break
    result.set(name, steps)
  }
  return result
}
export function projection(map: BoardMap, p: Player) {
  if (!onBoard(p) || p.side !== 'hunter') return new Map<string, number>()
  return withinStops(map, p.station, reachFor(p.role, map).cast)
}
export function centerBlock(map: BoardMap, p: Player, center: string) {
  if (p.side !== 'hunter' || !onBoard(p)) return '当前特员不可探测'
  if (!Object.hasOwn(map.stations, center)) return '请选择车站'
  const gap = distance(map, p.station, center)
  const { cast } = reachFor(p.role, map)
  return !Number.isFinite(gap)
    ? '圆心不可达'
    : gap > cast
      ? '超出投放范围 · ' + gap + ' / ' + cast + ' 站'
      : ''
}
export function nearStations(map: BoardMap, p: Player) {
  return onBoard(p) ? withinStops(map, p.station, reachFor(p.role, map).sight) : new Map<string, number>()
}
// One signal per station, even for a crowd, with no counts, identity, line,
// direction or movement trail. Iterate public geometry, never hidden seat
// order. A passive signal must not create a permanent identified sighting.
export function localSignals(s: GameState, p: Player, near = nearStations(s.map, p)): string[] {
  if (!onBoard(p)) return []
  if (s.intel.local && p.id === s.players[s.turn].id) return [...s.intel.local]
  const signals = new Set<string>()
  for (const other of s.players) {
    if (!onBoard(other) || other.side === p.side || !other.station) continue
    if (other.side === 'hunter' || !other.hidden || other.revealed) signals.add(other.station)
  }
  if (p.side === 'hunter') for (const e of s.intel.echoes) if (e.through >= s.round) signals.add(e.station)
  return Array.from(near.keys()).filter((n) => signals.has(n))
}
// Everyone on the running side already sees the hunters. Show the risk of
// entering a visible patrol's sight, without using any hidden enemy data.
export function watchedBy(s: GameState, station: string) {
  return s.players.filter(
    (p) =>
      p.side === 'hunter' &&
      onBoard(p) &&
      distance(s.map, p.station, station) <= reachFor(p.role, s.map).sight,
  )
}
