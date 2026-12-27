import { probeDirection, probeBand, visiblePlayers, visibleClues } from './engine'
import type { Side, BoardMap, GameState, ProbeClue } from './types'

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
      if (station === clue.from) continue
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

// Only public values are accepted here. Stronger forecasts can start from
// this geometric intersection, never from an unobserved current position.
export function intersection(map: BoardMap, clues: ProbeClue[], occupied: string[], exits: string[]) {
  const exact = clues.find((c) => c.station)
  if (exact?.station) return [exact.station]
  const groups = clues.map((c) => possibleStations(map, c)).sort((a, b) => (a?.size ?? 0) - (b?.size ?? 0))
  return [...(groups[0] ?? [])].filter(
    (n) =>
      (map.mode === 'relay' || map.mode === 'night' || !exits.includes(n)) &&
      groups.every((g) => g?.has(n)) &&
      !occupied.includes(n),
  )
}
export function evidence(s: GameState, side: Side) {
  const clues = visibleClues(s, side)
  if (!clues.length) return []
  const visible = visiblePlayers(s, side)
  const here = visible.map((p) => p.station)
  return Array.from(new Set(clues.map((c) => c.runnerId)), (id) => {
    const reports = clues.filter((c) => c.runnerId === id)
    // Exposure from a card, device or encounter can predate the first
    // sensor reading. Only apply the occupied-station filter to unseen seats.
    const exact = visible.find((p) => p.id === id)?.station ?? reports.find((c) => c.station)?.station
    return { id, reports, exact, candidates: exact ? [exact] : intersection(s.map, reports, here, s.exits) }
  })
}
export function clearEvidenceCache(map: BoardMap) {
  probeTables.delete(map)
}
