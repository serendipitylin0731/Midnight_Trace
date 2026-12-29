import { coverage, footprint, price, scanCost, scanBlock, sweepKinds, type ScanOrder } from '../intel'
import { distance, network } from '../rail'
import { projection, reachFor, withinStops } from '../sight'
import type { GameState, Move } from '../types'
import { routeField } from './railCost'
import { inferSignals, type Signals } from './signals'

// Estimate who could act on the result before the runners move again.
function survey(s: GameState, signals: Signals, top: number): ScanOrder | null {
  const p = s.players[s.turn]
  if (scanBlock(s) || signals.identified.size || signals.local.size) return null
  const later = s.players.slice(s.turn + 1).filter((q) => q.side === 'hunter')
  const remaining = s.points - scanCost(s.map)
  if (!later.length && !remaining) return null
  const { map } = s
  const graph = network(map)
  const weights = new Map<string, number>()
  let total = 0
  for (const [at, mass] of signals.current) {
    const gap = Math.min(
      remaining ? distance(map, p.station, at) - remaining : Infinity,
      ...later.map((q) => distance(map, q.station, at) - s.settings.hunterDie),
    )
    const help = 1 / (1 + Math.max(0, gap - 1) * 0.65)
    weights.set(at, mass * help)
    total += mass
  }
  if (total < 0.01) return null
  let best: ScanOrder | null = null
  let score = 0.048 + scanCost(s.map) * 0.032 + (s.intel.energy < 6 ? 0.06 : 0) + (top > 6 ? 0.12 : 0)
  const consider = (order: ScanOrder) => {
    const area = footprint(s, order)
    if (!area) return
    const zone = coverage(map, area)
    if (!zone.length) return
    let actionable = 0,
      sum = 0
    for (const at of zone) {
      actionable += weights.get(at) ?? 0
      sum += signals.current.get(at) ?? 0
    }
    const chance = Math.min(1, sum / total)
    const focus = 1 / Math.sqrt(1 + zone.length / 30)
    const information = 4 * chance * (1 - chance)
    const leverage = actionable / Math.max(0.01, sum)
    const merit = information * focus * leverage * (p.filter ? 1.12 : 1) - 0.016 * price(s, order.kind)
    if (merit > score) {
      best = order
      score = merit
    }
  }
  const centers = projection(map, p)
  for (const kind of sweepKinds) {
    if (scanBlock(s, kind)) continue
    for (const center of centers.keys()) {
      if (kind === 'line') {
        for (const l of graph.lines.get(center) ?? []) consider({ center, kind, line: l.id })
      } else consider({ center, kind })
    }
  }
  return best
}

export function pursuitPlan(s: GameState) {
  const p = s.players[s.turn],
    map = s.map,
    signals = inferSignals(s)
  const { current, cut, identified, local, urgency } = signals
  const peers = s.players.filter((h) => h.side === 'hunter' && h.id !== p.id)
  const sight = reachFor(p.role, map).sight
  const strongest = Math.max(0.25, ...current.values())
  const late = s.round === s.settings.rounds
  const interest = new Map<string, number>()
  for (const at of new Set([...current.keys(), ...cut.keys()])) {
    const here = current.get(at) ?? 0,
      next = cut.get(at) ?? 0
    // Compare public travel times. An already covered sightline is a poor
    // assignment unless the signal is close enough to catch immediately.
    const ahead = peers.filter((h) => distance(map, h.station, at) <= distance(map, p.station, at))
    const overlap = peers.some((h) => distance(map, h.station, at) <= reachFor(h.role, map).sight)
    const priority = (1 + ahead.length * 0.67) * (overlap ? 1.75 : 1)
    const weight = late ? here : here * 0.7 + next * 1.08 + Math.sqrt(here * next) * 0.5
    interest.set(at, weight / priority)
  }
  const peak = Math.max(0.25, ...interest.values())
  const field = routeField(s, 'hunter')
  const intercept = field(
    [...interest].map(([at, v]) => ({
      at,
      finish: () => -Math.sqrt(v / peak) * Math.min(15, 7 + peak * 1.25),
    })),
  )
  const cover = new Map<string, number>()
  function valueAt(at: string) {
    let value = cover.get(at)
    if (value !== undefined) return value
    value = 0
    for (const [n, d] of withinStops(map, at, sight)) {
      value += Math.min(1, (interest.get(n) ?? 0) / peak) / (1 + 0.5 * d)
    }
    value = Math.min(3, value * 0.65)
    cover.set(at, value)
    return value
  }
  const mark = (at: string) => (identified.has(at) ? 10000 : local.has(at) ? 500 : 0)
  const score = (_state: GameState, m: Move) => {
    let swept = 0
    for (const at of m.path) {
      const hit = mark(at)
      if (hit) return hit + Math.max(0, 8 - urgency(at)) * 0.8 - m.cost * 0.04 + swept * 0.05
      swept += Math.min(1, (current.get(at) ?? 0) / strongest)
    }
    const near = peers.filter((q) => distance(map, q.station, m.to) <= 1).length
    const block = (cut.get(m.to) ?? 0) / Math.max(0.1, peak)
    const credit = m.legs.length ? 0 : (p.prepaid ?? 0) + (m.deposit ?? 0)
    const travel = intercept.cost(m.to, m.line, credit)
    const idle = !m.legs.length && !m.deposit ? 1.15 : 0
    // A speculative patrol should break a ping-pong cycle. Known targets
    // and immediate local signals were handled before this penalty.
    const reverse = m.to !== p.station && m.to === p.previous?.from
    const retrace = reverse ? (p.previous?.reversed ? 4 : 1.45) : 0
    const sweep = Math.sqrt(swept) * (late ? 6 : 1.65)
    return (
      -Math.min(100, travel) * (late ? 0.18 : 1) +
      sweep -
      retrace -
      idle -
      near * 1.52 +
      (late ? 0 : valueAt(m.to) + Math.min(1, block) * 0.55)
    )
  }
  let scan: ScanOrder | null | undefined
  return { score, scan: () => (scan === undefined ? (scan = survey(s, signals, strongest)) : scan) }
}
