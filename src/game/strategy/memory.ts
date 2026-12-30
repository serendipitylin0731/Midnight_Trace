import type { GameState, Move } from '../types'

// This is a seat's own compressed belief, never the referee's player records.
// "first", "left" and "ticket" are hypotheses inferred from possible journeys.
export interface Hypothesis {
  at: string
  line: string | null
  left: number
  first?: string
  ticket: boolean
  mass: number
}
export type Tracks = Record<string, Hypothesis[]>
export interface Intent {
  target?: string
  action: string
  // An estimate, not the outcome of a future roll.
  note?: string
}
export interface RouteValue {
  value: number
  decisive: boolean
  intent: Intent
  signal?: boolean
  risk?: number
  nextExit?: number
  approach?: number
}
export interface SeatMemory {
  id?: string
  round?: number
  at?: string
  intent?: Intent
  trail?: string[]
  tracks?: Tracks
  reports?: number
  lead?: { round: number; stations: string[] }
}
export type Memories = Record<string, SeatMemory>

export function previousTurn(s: GameState, saved?: SeatMemory) {
  const p = s.players[s.turn]
  return saved && saved.id === p.id && saved.round === s.round - 1 && saved.at === p.station
    ? saved
    : undefined
}

export interface Observation {
  intent: Intent
  reports?: number
  signals?: string[]
  tracks?: Tracks
}

// Commit once on a completed turn, never on a preview, interrupted request or
// retry. The only execution feedback is this seat's own actual path. A route
// truncated by a catch must not clear the unvisited part of the itinerary.
export function rememberTurn(
  memory: SeatMemory | undefined,
  before: GameState,
  actual: string,
  seen: Observation | undefined,
  move?: Move,
) {
  if (!memory || !seen) return
  const p = before.players[before.turn]
  const prior = previousTurn(before, memory)
  const path = move?.path.slice(0, move.path.indexOf(actual) + 1) ?? []
  const swept = new Set([p.station, ...path])
  const tracks: Tracks = {}
  for (const [id, options] of Object.entries(seen.tracks ?? {})) {
    tracks[id] = options.filter((x) => !swept.has(x.at))
  }
  Object.assign(memory, {
    id: p.id,
    round: before.round,
    at: actual,
    intent: seen.intent,
    reports: seen.reports,
    trail: [...(prior?.trail ?? []), p.station].slice(-4),
    lead: seen.signals?.length
      ? { round: before.round, stations: seen.signals.filter((at) => !swept.has(at)) }
      : prior?.lead && before.round - prior.lead.round < 5
        ? prior.lead
        : undefined,
    tracks,
  })
}
