import { changeFare, network, rideFare } from '../rail'
import type { BoardMap, GameState, Side } from '../types'

type Track = { at: string; line: string | null; index: number; incoming: Edge[] }
interface Edge {
  from: Track
  fare: number
  change: number
}
interface Timetable {
  byStop: Map<string, Map<string | null, Track>>
  tracks: Track[]
  single: Map<string, Field>
}
export type Goal = { at: string; finish?: (line: string | null) => number }
export interface Field {
  cost: (at: string, line?: string | null, credit?: number) => number
  trail: (at: string, line?: string | null, limit?: number) => string[]
  goal: (at: string, line?: string | null) => string | undefined
}
const lines = new WeakMap<BoardMap, Map<string, Timetable>>()
export function forgetTimetable(map: BoardMap) {
  lines.delete(map)
}

// Estimate multi-turn journeys. The arrival line is part of every vertex.
// Exact one-turn actions, including express fares, always come from the referee.
function timetable(map: BoardMap, die: number, transfer: number): Timetable {
  const key = die + '/' + transfer
  let cache = lines.get(map)
  if (!cache) lines.set(map, (cache = new Map()))
  const known = cache.get(key)
  if (known) return known
  const graph = network(map),
    tracks: Track[] = [],
    byStop: Timetable['byStop'] = new Map()
  for (const [at, routes] of graph.lines) {
    const ids = new Map<string | null, Track>()
    for (const line of [null, ...routes.map((l) => l.id)]) {
      const node = { at, line, index: tracks.length, incoming: [] }
      tracks.push(node)
      ids.set(line, node)
    }
    byStop.set(at, ids)
  }
  for (const from of tracks) {
    for (const route of graph.lines.get(from.at)!) {
      const i = graph.indices.get(route)!.get(from.at)!,
        n = route.stops.length
      const change = changeFare(map, from.at, from.line, route.id, transfer)
      // Rounding affects short rides more than long runs on high speed lines.
      const run = route.service === 'maglev' ? 1 : Math.max(1, Math.min(n - 1, die + 1))
      const fare = change + rideFare(route.service, run) / run + Math.max(0, change - die) * 0.65
      for (const j of [i - 1, i + 1]) {
        const to = route.stops[route.loop ? (j + n) % n : j]
        if (to) byStop.get(to)!.get(route.id)!.incoming.push({ from, fare, change })
      }
    }
  }
  if (cache.size >= 4) cache.delete(cache.keys().next().value!)
  const table = { tracks, byStop, single: new Map<string, Field>() }
  cache.set(key, table)
  return table
}

// A reverse shortest-path pass can answer every candidate landing at once.
// Its seed costs encode the *next* obligation, with the correct arrival
// platform. This also permits a ticket to be validated before either contact.
export function routeField(s: Pick<GameState, 'map' | 'settings'>, side: Side) {
  const die = side === 'hunter' ? s.settings.hunterDie : s.settings.runnerDie
  const { tracks, byStop, single } = timetable(s.map, die, s.settings.transfer)
  const find = (at: string, line: string | null) => byStop.get(at)?.get(line) ?? byStop.get(at)?.get(null)
  return (goals: Goal[], hazard?: ReadonlyMap<string, number>): Field => {
    // Reuse only neutral, public distances. Never cache a seat's risk,
    // forecast or biased destination in a timetable shared with its rivals.
    const key = !hazard && goals.length === 1 && !goals[0].finish ? goals[0].at : undefined
    const previous = key && single.get(key)
    if (previous) return previous
    const price = new Float64Array(tracks.length).fill(Infinity)
    const first = new Float32Array(tracks.length)
    const next = new Int32Array(tracks.length).fill(-1)
    const goalsAt = new Int32Array(tracks.length).fill(-1)
    const pending = new Uint8Array(tracks.length),
      queue: Track[] = []
    for (const { at, finish } of goals) {
      const nodes = byStop.get(at)
      if (!nodes) continue
      for (const t of nodes.values()) {
        const d = finish?.(t.line) ?? 0
        if (!Number.isFinite(d) || d >= price[t.index]) continue
        price[t.index] = d
        goalsAt[t.index] = t.index
        if (!pending[t.index]) queue.push(t)
        pending[t.index] = 1
      }
    }
    for (let i = 0; i < queue.length; i++) {
      const stop = queue[i]
      pending[stop.index] = 0
      const cost = price[stop.index] + (hazard?.get(stop.at) ?? 0)
      if (!Number.isFinite(cost)) continue
      for (const { from, fare, change } of stop.incoming) {
        if (!(cost + fare + 1e-7 < price[from.index])) continue
        price[from.index] = cost + fare
        first[from.index] = change
        next[from.index] = stop.index
        goalsAt[from.index] = goalsAt[stop.index]
        if (!pending[from.index]) queue.push(from)
        pending[from.index] = 1
      }
    }
    const field: Field = {
      goal(at, line = null) {
        const node = find(at, line)
        return node && tracks[goalsAt[node.index]]?.at
      },
      cost(at, line = null, credit = 0) {
        const t = find(at, line)
        return t ? price[t.index] - Math.min(credit, first[t.index]) : Infinity
      },
      trail(at, line = null, limit = Infinity) {
        const path: string[] = []
        let id = find(at, line)?.index ?? -1
        while (id >= 0 && next[id] >= 0 && path.length < limit && path.length < tracks.length) {
          id = next[id]
          path.push(tracks[id].at)
        }
        return path
      },
    }
    if (key) {
      if (single.size >= 40) single.delete(single.keys().next().value!)
      single.set(key, field)
    }
    return field
  }
}
export const targets = (stations: Iterable<string>): Goal[] => Array.from(stations, (at) => ({ at }))
export function afterStep(s: GameState) {
  const shift = s.ops.shift
  return shift && shift.round === s.round + 1
    ? [...s.exits.filter((n) => !shift.closing.includes(n)), ...shift.opening]
    : s.exits
}
