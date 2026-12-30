import { coverage, footprint, price, scanCost, scanBlock, sweepKinds, type ScanOrder } from '../intel'
import { distance, network } from '../rail'
import { projection, reachFor, withinStops } from '../sight'
import type { GameState, Move } from '../types'
import { routeField } from './railCost'
import { inferSignals, type Signals } from './signals'
import { previousTurn, type RouteValue, type SeatMemory } from './memory'
import { publicReach } from './forecast'
import { publicFares, travelRules } from '../planner'
import { currentPatrol } from '../patrol'

export interface Survey {
  order: ScanOrder
  value: number
  stations: number
  focus: string
}

// A useful query separates plausible branches that this seat (after paying)
// or a later teammate can act on. A large circle full of already known empty
// stations and an unactionable last-seat scan have little or no value.
function survey(s: GameState, signals: Signals) {
  const p = s.players[s.turn]
  const options: Survey[] = []
  const remaining = s.points - scanCost(s.map)
  const later = s.players.slice(s.turn + 1).filter((q) => q.side === 'hunter')
  if (scanBlock(s) || signals.identified.size || signals.local.size === 1 || (!later.length && !remaining))
    return options
  const graph = network(s.map)
  const rules = travelRules(s, p)
  const here = publicFares(s.map, p.station, p.line, rules.modifier, remaining, rules)
  const checked = new Set(s.intel.checked?.stops)
  const blank = new Set<string>(checked)
  const hot: Set<string>[] = []
  for (const c of currentPatrol(s)?.circles ?? []) {
    const stops = coverage(s.map, c)
    if (c.count) hot.push(new Set(stops))
    else for (const at of stops) blank.add(at)
  }
  const peers = later.map((q) => publicReach(s, s.players.indexOf(q)))
  const weights = new Map<string, number>()
  let total = 0
  for (const [at, mass] of signals.current) {
    const direct = here.has(at) && at !== p.station
    const backup = Math.max(0, ...peers.map((g) => g.get(at)?.chance ?? 0))
    const distanceLeft = Math.max(0, distance(s.map, p.station, at) - remaining)
    const follow = s.round === s.settings.rounds ? 0 : 0.44 / (1 + distanceLeft * 0.55)
    weights.set(at, mass * Math.max(Number(direct), 0.88 * backup, follow))
    total += mass
  }
  if (total < 0.01) return options
  const consider = (order: ScanOrder) => {
    const area = footprint(s, order)
    if (!area) return
    const zone = coverage(s.map, area)
    let sum = 0,
      actionable = 0,
      focusAt = '',
      peak = 0,
      fresh = 0
    const overlap = hot.map(() => 0)
    for (const at of zone) {
      if (blank.has(at)) continue
      const i = hot.findIndex((set) => set.has(at))
      if (i < 0) fresh++
      else overlap[i]++
      const n = signals.current.get(at) ?? 0
      sum += n
      actionable += weights.get(at) ?? 0
      if (n > peak) {
        peak = n
        focusAt = at
      }
    }
    if (!focusAt || !actionable) return
    // Split a hot region or cover previously unobserved stops. Duplicating
    // a whole free report is only useful with a thermal or decoy filter.
    const split = overlap.some((n, i) => n > 0 && n < hot[i].size)
    if (!fresh && !split && !p.filter) return
    const chance = sum / total
    const information = 4 * chance * (1 - chance)
    const focus = 1 / Math.sqrt(1 + zone.length / 19)
    const leverage = actionable / sum
    const threshold = 0.06 + scanCost(s.map) * 0.054 + (s.intel.energy < 6 ? 0.05 : 0)
    const value =
      information *
        focus *
        leverage *
        (p.filter ? 1.22 : 1) *
        (signals.lost ? 1.42 : 1) *
        (split ? 1.32 : 1) -
      0.02 * price(s, order.kind) -
      threshold
    options.push({ order, value, stations: zone.length, focus: focusAt })
  }
  const centers = projection(s.map, p)
  for (const kind of sweepKinds) {
    if (scanBlock(s, kind)) continue
    for (const center of centers.keys()) {
      if (kind === 'line')
        for (const line of graph.lines.get(center) ?? []) consider({ center, kind, line: line.id })
      else consider({ center, kind })
    }
  }
  options.sort((a, b) => b.value - a.value)
  const picks: Survey[] = []
  for (const option of options) {
    if (picks.some((x) => x.order.kind === option.order.kind && x.focus === option.focus)) continue
    if (picks.filter((x) => x.order.kind === option.order.kind).length < 2) picks.push(option)
  }
  return picks
}

// Each hunter independently predicts the cheapest division of patrols from
// visible allied locations. No teammate's private sensor feed or plan is read.
// Assign marginal coverage greedily, discounting neighboring choke points.
function assignment(s: GameState, signals: Signals, prior?: SeatMemory) {
  const p = s.players[s.turn],
    map = s.map
  const hunters = s.players.filter((q) => q.side === 'hunter')
  const stops = new Set([...signals.cut.keys(), ...signals.current.keys(), ...signals.corridors.keys()])
  const late = s.round === s.settings.rounds
  const peak = new Map<string, number>()
  for (const at of stops) {
    const here = signals.current.get(at) ?? 0,
      soon = signals.cut.get(at) ?? 0
    const later = signals.corridors.get(at) ?? 0
    const traffic = late ? here : 0.65 * here + soon + 0.35 * Math.sqrt(soon * here) + later
    if (traffic > 0) peak.set(at, traffic)
  }
  // A wide prior can otherwise leave every spare hunter on the same side
  // of the network. Leave a small patrol incentive on alternate approaches.
  if (!late) {
    const targets = s.round < s.settings.rounds * 0.44 ? [...s.meetings, ...s.ops.checkpoints] : s.exits
    for (const at of targets) if (!peak.has(at)) peak.set(at, 0.22)
  }
  const score = (at: string) => peak.get(at) ?? 0
  const field = routeField(s, 'hunter')
  // Reserve room for downstream junctions. A cluster of nearby readings
  // can otherwise fill every candidate slot before a useful cut is considered.
  const byTraffic = [...peak.keys()].sort((a, b) => score(b) - score(a))
  const ahead = byTraffic
    .filter((at) => signals.corridors.has(at))
    .sort((a, b) => signals.corridors.get(b)! - signals.corridors.get(a)!)
  const candidates = [...new Set([...byTraffic.slice(0, 22), ...ahead.slice(0, 8)])]
  const sites = candidates.map((at) => {
    const route = field([{ at }])
    const prices = hunters.map((h) => route.cost(h.station, h.line, h.prepaid))
    return { at, prices, weight: score(at) }
  })
  const taken = new Set<number>()
  let goal: string | undefined
  const reserved: string[] = []
  for (let i = 0; i < hunters.length; i++) {
    let value = 0,
      member = -1,
      place = ''
    for (const site of sites) {
      if (site.weight < 0.01) continue
      for (const [j, h] of hunters.entries()) {
        if (taken.has(j)) continue
        const cost = site.prices[j]
        const remaining = cost / (1 + (s.settings.hunterDie + 1) / 2)
        const keep = h === p && prior?.intent?.target === site.at ? 1.23 : 1
        const future = (signals.corridors.get(site.at) ?? 0) + 0.45 * (signals.cut.get(site.at) ?? 0)
        const downstream = Math.min(1, future / score(site.at))
        const timing = remaining <= 1 || late ? 1 : 0.3 + downstream
        const bid = (keep * Math.sqrt(site.weight) * timing) / (1 + remaining)
        if (bid > value) {
          value = bid
          member = j
          place = site.at
        }
      }
    }
    if (member < 0) break
    taken.add(member)
    if (hunters[member] === p) goal = place
    else reserved.push(place)
    for (const site of sites) {
      const gap = distance(map, place, site.at)
      if (gap <= 4) site.weight *= [0, 0.05, 0.2, 0.54, 0.79][gap]
    }
  }
  const importance = new Map<string, number>()
  const peers = hunters.filter((h) => h !== p)
  for (const [at, w] of peak) {
    const overlap = peers.some((h) => distance(map, h.station, at) <= reachFor(h.role, map).sight)
    const covered = reserved.some((n) => distance(map, n, at) <= 2)
    const here = goal ? distance(map, goal, at) : Infinity
    const focus = here === 0 ? 2.2 : here <= 2 ? 1.35 : 1
    importance.set(at, w * focus * (overlap ? 0.47 : 1) * (covered && here > 2 ? 0.34 : 1))
  }
  const max = Math.max(0.01, ...importance.values())
  const intercept = field(
    Array.from(importance, ([at, n]) => ({
      at,
      finish: () => -Math.sqrt(n / max) * Math.min(18, 9 + max * 0.65),
    })),
  )
  const assigned = goal ? field([{ at: goal }]) : undefined
  return { intercept, goal, assigned, importance, max, peers }
}

export function pursuitPlan(s: GameState, memory?: SeatMemory) {
  const p = s.players[s.turn],
    map = s.map
  const prior = previousTurn(s, memory)
  const signals = inferSignals(s, memory)
  const { local, identified, current, cut, next, urgency } = signals
  const { intercept, goal, assigned, importance, max, peers } = assignment(s, signals, prior)
  const sight = reachFor(p.role, map).sight
  const peak = Math.max(0.01, ...current.values())
  const top = Math.max(0.01, ...cut.values())
  const late = s.round === s.settings.rounds
  const cover = new Map<string, number>()
  const approach = intercept.cost(p.station, p.line, p.prepaid)
  const objective = assigned?.cost(p.station, p.line, p.prepaid) ?? Infinity
  const advance = !late && Number.isFinite(objective) && objective > s.settings.hunterDie
  const options = survey(s, signals)
  function valueAt(at: string) {
    const prior = cover.get(at)
    if (prior !== undefined) return prior
    let value = 0
    for (const [n, d] of withinStops(map, at, sight)) {
      const likely = (importance.get(n) ?? 0) / max
      value += (likely + Math.min(1, (next.get(n) ?? 0) / 4) * 0.65) / (1 + d * 0.45)
    }
    value = Math.min(4.6, Math.sqrt(value) * 1.7)
    cover.set(at, value)
    return value
  }
  function assess(_t: GameState, m: Move): RouteValue {
    // Check the whole itinerary for a guaranteed capture first. An anonymous
    // return earlier on that route cannot make a certain capture worse.
    const hit = m.path.find((at) => identified.has(at))
    if (hit)
      return {
        value: 10000 + Math.max(0, 8 - urgency(hit)) * 0.8 - m.cost * 0.04,
        decisive: true,
        intent: { target: hit, action: '截获已暴露目标' },
      }
    const pings = m.path.filter((at) => local.has(at))
    const credit = m.legs.length ? 0 : (p.prepaid ?? 0) + (m.deposit ?? 0)
    const target = advance ? goal : (intercept.goal(m.to, m.line) ?? goal)
    const travel = intercept.cost(m.to, m.line, credit)
    const progress = advance ? objective - assigned!.cost(m.to, m.line, credit) : approach - travel
    const sweep = m.path.reduce((sum, at) => sum + Math.min(1, (current.get(at) ?? 0) / peak), 0)
    const inspect = m.path.filter((n) => signals.fresh.has(n)).length
    const near = peers.filter((h) => distance(map, h.station, m.to) <= 1).length
    const block = (cut.get(m.to) ?? 0) / top
    const guarding = !late && (block > 0.55 || (target === m.to && block > 0.25))
    const idle = !m.legs.length && !m.deposit
    const reverse = m.to !== p.station && m.to === p.previous?.from
    const retrace = reverse ? (p.previous?.reversed ? 5 : 1.6) : prior?.trail?.includes(m.to) ? 0.85 : 0
    const value =
      -Math.min(100, travel) * (late ? 0.12 : advance ? 0.46 : 1) +
      Math.sqrt(sweep) * (late ? 8 : 2.35) +
      (advance ? progress * 1.05 : 0) +
      Math.sqrt(inspect) * 2.1 -
      retrace -
      (idle && !guarding ? (p.previous?.stops === 0 ? 4 : 1.7) : 0) -
      near * 1.65 +
      (late ? 0 : valueAt(m.to) + block * 2.45)
    if (pings.length) {
      const closest = pings.sort((a, b) => urgency(a) - urgency(b))[0]
      // If it is a decoy, a route through several pings, ending on a useful
      // interchange, is better than stopping on the first one.
      return {
        value: 70 + value * 0.3 + 5 * (pings.length - 1) + Math.max(0, 8 - urgency(closest)) * 0.38,
        decisive: false,
        signal: true,
        intent: { action: '沿途核查信号', target: closest, note: pings.join('→') },
      }
    }
    const action = inspect
      ? '沿线排查信号圈'
      : guarding
        ? '封堵要道'
        : signals.lost
          ? '追查失联路线'
          : late
            ? '沿线搜捕'
            : advance && signals.fresh.size
              ? '绕到信号前方'
              : '分区拦截'
    return {
      value,
      decisive: false,
      approach: progress,
      intent: { action, target, note: guarding ? '预计有对手经过' : undefined },
    }
  }
  return {
    assess,
    score: (t: GameState, m: Move) => assess(t, m).value,
    signals,
    options,
    goal,
    scan: () => (options[0]?.value > 0 ? options[0].order : null),
  }
}
