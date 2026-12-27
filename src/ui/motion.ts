import type { GameState, Move, Side } from '../game/types'

// A clip lives only in the current viewer's React tree. Revealing a runner's
// endpoint to a hunter must never give away the preceding route.
export type Clip = {
  id: string
  role: string
  stops: string[]
  via: string[]
  duration: number
  escaped: boolean
  number: number
}
export function tripForView(
  before: GameState,
  after: GameState,
  step: Move,
  viewer: Side,
  speed = 1,
): Clip | null {
  const p = before.players[before.turn],
    end = after.players[before.turn]
  if (p.side === 'runner' && viewer === 'hunter') return null
  const count = end.stats.stops - p.stats.stops
  if (!count || count > step.path.length || end.station !== step.path[count - 1]) return null
  const stops = [p.station, ...step.path.slice(0, count)]
  const via: string[] = []
  let n = 0
  for (const leg of step.legs) {
    n += leg.steps
    if (n >= count) break
    if (n > 0) via.push(stops[n])
  }
  return {
    id: p.id,
    role: p.role,
    stops,
    via,
    duration: Math.min(720, 260 + count * 78) / speed,
    escaped: end.escaped,
    number: before.round * before.players.length + before.turn,
  }
}
