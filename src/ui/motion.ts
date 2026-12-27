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
  signal?: 'capture' | 'escape' | 'ticket' | 'chance'
  caught?: string
  number: number
}
export function tripForView(
  before: GameState,
  after: GameState,
  step: Move,
  viewer: Side,
  speed = 1,
  viewerId?: string,
): Clip | null {
  const p = before.players[before.turn],
    end = after.players[before.turn]
  if (p.side === 'runner' && viewer === 'hunter') return null
  const count = end.stats.stops - p.stats.stops
  if (!count || count > step.path.length || end.station !== step.path[count - 1]) return null
  const stops = [p.station, ...step.path.slice(0, count)]
  const caught =
    end.stats.catches > p.stats.catches
      ? after.players.find((q, i) => q.captured && !before.players[i].captured)
      : undefined
  const personal = p.id === viewerId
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
    signal: caught
      ? 'capture'
      : end.escaped
        ? 'escape'
        : p.side === viewer && end.ticket && !p.ticket
          ? 'ticket'
          : personal && end.previous?.found
            ? 'chance'
            : undefined,
    caught: caught?.id,
    number: before.round * before.players.length + before.turn,
  }
}

// The map is schematic. Adjacent inter-station distances vary dramatically,
// so allocate animation time by projected length rather than station count.
type Positions = Record<string, { x: number; y: number }>
export function fractions(route: string[], xy: Positions) {
  const lengths = [0]
  for (let i = 1; i < route.length; i++) {
    const a = xy[route[i - 1]],
      b = xy[route[i]]
    lengths.push(lengths[i - 1] + Math.hypot(b.x - a.x, b.y - a.y))
  }
  const total = lengths.at(-1)!
  return lengths.map((x, i) => (total ? x / total : i / Math.max(1, lengths.length - 1)))
}
export function pointAt(stops: number[], progress: number) {
  let leg = 0
  while (leg < stops.length - 2 && progress >= stops[leg + 1]) leg++
  const span = stops[leg + 1] - stops[leg]
  return { leg, t: span > 0 ? Math.max(0, Math.min(1, (progress - stops[leg]) / span)) : 0 }
}
// Inverse of the cubic smoothstep used by the mesh and the route trace.
export function timeAt(distance: number) {
  return 0.5 - Math.sin(Math.asin(Math.max(-1, Math.min(1, 1 - 2 * distance))) / 3)
}
