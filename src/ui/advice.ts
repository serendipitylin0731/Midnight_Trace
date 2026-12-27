import { visiblePlayers } from '../game/engine'
import { needsStamp } from '../game/operations'
import { destinations, plan, type AdvicePolicy, type Journey } from '../game/planner'
import type { GameState, Player } from '../game/types'

// The guide and the highlighted path use precisely the same fare rules.
// A hunter may learn about a runner only via visiblePlayers. No secret
// coordinate influences the order of destinations or the plotted path.
export interface TravelAdvice {
  to: string
  trip: Journey | null
  blocked?: string
  avoided?: string
  stamp?: string
  contact?: string
}
export function suggestions(s: GameState, player: Player, targets: string[]): TravelAdvice[] {
  const { map, settings } = s
  const { station, line, side } = player
  const foes = new Set(
    visiblePlayers(s, side)
      .filter((p) => p.side !== side)
      .map((p) => p.station),
  )
  const stamps = new Set(needsStamp(s, player) ? s.ops.checkpoints : [])
  const run = (list: string[], policy: AdvicePolicy) =>
    list.length === 1
      ? [{ to: list[0], trip: plan(map, station, line, list[0], settings.transfer, policy) }]
      : destinations(map, station, line, list, settings.transfer, policy)
  const groups = [
    targets.filter((t) => !stamps.size || !s.exits.includes(t)),
    targets.filter((t) => stamps.size && s.exits.includes(t)),
  ]
  const rows = groups.flatMap<TravelAdvice>((list, i) => {
    if (!list.length) return []
    const rules: AdvicePolicy = { prepaid: player.prepaid, validateAt: i ? stamps : undefined }
    const direct = run(list, rules)
    const first = (t: Journey | null) => t?.stops.find((n) => foes.has(n))
    if (side === 'hunter') return direct.map((r) => ({ ...r, contact: first(r.trip) }))
    const blocked = direct.filter((r) => first(r.trip)).map((r) => r.to)
    const alternative = new Map(
      blocked.length ? run(blocked, { ...rules, avoid: foes }).map((v) => [v.to, v.trip]) : [],
    )
    return direct.map(({ to, trip: shortest }) => {
      const barrier = first(shortest)
      const detour = alternative.get(to)
      const trip = detour ?? shortest
      return {
        to,
        trip,
        stamp: trip?.stops.find((n) => stamps.has(n)),
        blocked: detour ? undefined : barrier,
        avoided: detour ? barrier : undefined,
      }
    })
  })
  return rows.sort(
    (a: TravelAdvice, b: TravelAdvice) =>
      Number(!!a.blocked) - Number(!!b.blocked) || (a.trip?.cost ?? Infinity) - (b.trip?.cost ?? Infinity),
  )
}
