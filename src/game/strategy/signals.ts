import { coverage } from '../intel'
import { distance, distances, network } from '../rail'
import { nearStations } from '../sight'
import { onBoard } from '../score'
import type { GameState } from '../types'
import { afterStep, routeField, type Field } from './railCost'

type Mass = Map<string, number>
const add = (mass: Mass, at: string, n: number) => {
  if (n > 0) mass.set(at, (mass.get(at) ?? 0) + n)
}
export type Signals = ReturnType<typeof inferSignals>

// A hunter gets only the projected view. The two maps distinguish where a
// runner may already be from where a blocker can get ahead of them. No seat
// identity is attached to a local return or to a scan.
export function inferSignals(s: GameState) {
  const { map } = s,
    graph = network(map),
    p = s.players[s.turn]
  const live = s.players.filter((x) => x.side === 'runner' && onBoard(x))
  const identified = new Set(live.filter((x) => x.station).map((x) => x.station))
  const local = new Set(s.intel.local)
  const seen = nearStations(map, p)
  const stride = (s.settings.runnerDie + 1) / 2 + 0.55
  const gates = afterStep(s)
  const current: Mass = new Map(),
    cut: Mass = new Map()
  const rounds = s.settings.rounds
  const early = Math.min(1, Math.max(0, (rounds * 0.52 - s.round) / Math.max(3, 0.31 * rounds)))
  const needEarly = s.meetings.length > 0 || s.ops.checkpoints.length > 0
  const earlyStops = [...new Set([...s.meetings, ...s.ops.checkpoints])]
  const field = routeField(s, 'runner')
  const exits = gates.map((at) => ({ at, plan: field([{ at }]) }))
  const outbound = (from: string) =>
    exits.map((g) => ({ ...g, cost: g.plan.cost(from) })).sort((a, b) => a.cost - b.cost)
  // Common spawn regions, contact hubs, the active exits and their feeder
  // lines are public. Weight several corridors even where one is cheapest.
  function project(from: string, path: string[], lead: number, weight: number, terminal = false) {
    const trail = [from, ...path]
    const max = Math.max(0, path.length - Number(terminal))
    const focus = Math.min(max, lead)
    const spread = Math.min(4, 1.05 + lead * 0.3)
    for (let i = 0; i < trail.length; i++) {
      const at = trail[i]
      if (i <= max) add(current, at, weight * Math.exp(-Math.abs(i - focus) / spread))
      const ahead = Math.min(path.length, focus + stride * 1.35)
      add(cut, at, weight * Math.exp(-Math.abs(i - ahead) / spread))
    }
  }
  // Unchosen starts are not leads. Only partial scenarios lack some records.
  // Later sightings supersede departures and are projected separately below.
  const records = live.map((x) => s.sightings[x.id])
  const origins = records.every(Boolean)
    ? records.filter((r) => r.origin).map((r) => r.station)
    : map.runnerStarts
  const inbound = needEarly && early > 0 ? field(earlyStops.map((at) => ({ at }))) : null
  if (inbound) for (const at of origins) project(at, inbound.trail(at), s.round * stride, early * 0.65)
  for (const at of earlyStops) {
    add(current, at, 0.24 + early * 0.72)
    add(cut, at, 0.38 + early * 1.08)
  }
  const sources = needEarly ? earlyStops : origins
  const lead = Math.max(0, (s.round - (needEarly ? Math.max(2, rounds * 0.23) : 0)) * stride * 0.76)
  for (const at of sources) {
    const paths = outbound(at).slice(0, 3)
    for (const [i, g] of paths.entries()) {
      const track = g.plan.trail(at)
      const share = (1 - 0.85 * early * Number(needEarly)) / (1 + i * 0.65)
      project(at, track, lead, share, true)
      const pre = track.at(-2) ?? at
      add(cut, pre, 0.75 * share)
      add(cut, g.at, 0.4 * share)
    }
  }
  for (const gate of gates) {
    const late = s.round / rounds
    add(cut, gate, 0.05 + late * 0.65)
    for (const at of graph.adjacent.get(gate) ?? []) add(current, at, 0.05 + late * 0.36)
  }
  // Identified sightings age along the railway. The cloud widens with time.
  // The projection never treats an old marker as a guaranteed current hit.
  for (const x of live) {
    const last = s.sightings[x.id]
    if (!last || x.station) continue
    // Runners have already moved once by the first hunter turn.
    const age = Math.max(1, s.round - last.round + (last.origin ? 1 : 0))
    if (age > 4) continue
    const budget = age * stride
    const decayed = 6 / age
    for (const [at, d] of distances(map, last.station)) {
      if (d > budget + 3) break
      add(current, at, decayed * 0.3 * Math.exp(-Math.abs(d - budget * 0.8) / 2))
    }
    const aims: Field[] = outbound(last.station)
      .slice(0, 2)
      .map((g) => g.plan)
    if (early > 0.3 && inbound) aims.unshift(inbound)
    for (const [i, f] of aims.entries())
      project(last.station, f.trail(last.station, last.line), budget, decayed / (1 + i * 0.7))
  }
  // Treat the *entire* footprint as evidence. A cold thermal reading rules
  // out heat, a mixed reading discounts decoys. Silence never excludes stealth.
  const decoys = new Set<string>()
  for (const r of s.intel.reports.slice(-4)) {
    const age = s.round - r.round
    if (age < 0 || age > 3) continue
    const region = coverage(map, r)
    const hot = r.count > 0 && r.heat !== false
    const confidence = r.heat === true || r.mixed === false ? 1 : r.mixed ? 0.4 : 0.77
    const factor = hot ? (confidence * Math.min(2, r.count)) / (1 + 0.9 * age) : 0
    const now = (18 * factor) / Math.sqrt(Math.max(1, region.length))
    for (const at of region) {
      if (hot) {
        add(current, at, now + (current.get(at) ?? 0) * factor)
        add(cut, at, now * 0.56)
        if (age > 0) {
          for (const n of graph.adjacent.get(at) ?? []) add(current, n, now * 0.3)
        }
      } else {
        if (!age && r.heat === false) decoys.add(at)
        const silence = age ? 0.73 : 0.13
        current.set(at, (current.get(at) ?? 0) * silence)
        cut.set(at, (cut.get(at) ?? 0) * Math.sqrt(silence))
      }
    }
  }
  const taken = new Set(s.players.filter((h) => h.side === 'hunter').map((h) => h.station))
  for (const at of taken) current.delete(at)
  for (const at of seen.keys()) if (!local.has(at)) current.set(at, (current.get(at) ?? 0) * 0.12)
  for (const at of new Set([...local, ...identified])) {
    if (decoys.has(at) && !identified.has(at)) continue
    const n = identified.has(at) ? 36 : 17
    add(current, at, n)
    for (const { plan } of outbound(at).slice(0, 2)) {
      const path = plan.trail(at)
      for (const [i, step] of path.slice(0, 6).entries())
        add(cut, step, (n * 0.45) / (1 + Math.abs(i - stride)))
    }
  }
  for (const at of decoys) if (!identified.has(at)) local.delete(at)
  const urgency = (at: string) => Math.min(...gates.map((n) => distance(map, n, at)))
  return { current, cut, identified, local, urgency, live: live.length }
}
