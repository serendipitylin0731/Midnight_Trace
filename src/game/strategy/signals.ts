import { coverage, type ScanReport } from '../intel'
import { meetingGoal } from '../operations'
import { publicFares, publicJourneys, type Travel } from '../planner'
import { distance, network } from '../rail'
import { nearStations } from '../sight'
import { onBoard } from '../score'
import type { GameState, Move, Player } from '../types'
import { mission, type Progress } from './mission'
import { previousTurn, type Hypothesis, type SeatMemory, type Tracks } from './memory'

type Mass = Map<string, number>
const add = (mass: Mass, at: string, n: number) => {
  if (n > 0) mass.set(at, (mass.get(at) ?? 0) + n)
}
export type Signals = ReturnType<typeof inferSignals>

const width = 18
// Merge equivalent paths, then normalize each runner separately. Never let
// the number of branches at a busy junction multiply the number of people.
function compact(states: Hypothesis[], limit = width) {
  const merged = new Map<string, Hypothesis>()
  for (const h of states) {
    if (!(h.mass > 0)) continue
    const key = [h.at, h.line, h.left, h.first, h.ticket].join('|')
    const existing = merged.get(key)
    if (existing) existing.mass += h.mass
    else merged.set(key, { ...h })
  }
  const top = [...merged.values()].sort((a, b) => b.mass - a.mass).slice(0, limit)
  const total = top.reduce((a, b) => a + b.mass, 0)
  for (const h of top) h.mass /= total
  return top
}

// Expand an uncertainty distribution rather than following a marker. Every
// step fits one of the public movement budgets, ends on a concrete platform
// and updates its own hypothetical contacts and ticket. No RNG or true
// runner journey, cards, progress, visibility flags or future roll is used.
export function inferSignals(s: GameState, memory?: SeatMemory) {
  const { map, round } = s
  const p = s.players[s.turn]
  const prior = previousTurn(s, memory)
  const live = s.players.filter((x) => x.side === 'runner' && onBoard(x))
  const identified = new Set(live.flatMap((x) => (x.station ? [x.station] : [])))
  const local = new Set(s.intel.local)
  const seen = nearStations(map, p)
  const guards = new Set(s.players.filter((h) => h.side === 'hunter').map((h) => h.station))
  const taken = new Set([...guards, ...(s.intel.checked?.stops ?? [])])
  const stages = mission(s)
  const count = meetingGoal(s),
    die = s.settings.runnerDie
  const origin: Progress = { left: count, ticket: map.mode !== 'relay' }
  const base: Progress = round > s.settings.rounds * 0.5 ? { left: 0, ticket: true } : origin
  const current: Mass = new Map(),
    cut: Mass = new Map(),
    next: Mass = new Map()
  const corridors: Mass = new Map()
  const graph = network(map)
  const tracks: Tracks = {}
  const journeys = new Map<string, Move[]>()
  const open = new Set(s.exits)
  const future = new Set(stages.gates)
  const start = (at: string, line: string | null, progress: Progress, mass = 1): Hypothesis => ({
    at,
    line,
    ...progress,
    mass,
  })
  const max = die + 2
  const budgets = Array.from({ length: max }, (_, i) => (i < die ? 0.79 / die : i === die ? 0.14 : 0.07))
  function rides(h: Hypothesis, atRound: number) {
    const now = atRound === round ? s.ops.now : s.ops.next?.round === atRound ? s.ops.next : null
    const key = [h.at, h.line, now?.id, h.ticket].join('|')
    let choices = journeys.get(key)
    if (!choices) {
      const rules: Travel = {
        modifier: s.settings.transfer + Number(now?.id === 'gates'),
        discount: Number(now?.id === 'moving' || now?.id === 'net'),
        stride: now?.id === 'rhythm' ? 3 : undefined,
        connector: now?.id === 'shuttle',
        slow: now?.id === 'work' ? now.line : undefined,
        express: now?.id === 'bypass' ? now.line : undefined,
      }
      choices = publicJourneys(map, h.at, h.line, max, rules, h.ticket ? [] : s.ops.checkpoints)
      journeys.set(key, choices)
    }
    return choices
  }

  // Conditional on a die budget, prefer progress but retain plausible short
  // stops, detours, transfers and alternate exits. Forward passage mass is
  // distinct from landing mass: a hunter can intercept before the next stop.
  function advance(from: Hypothesis[], r: number, lead = 0) {
    const out: Hypothesis[] = []
    const terminals = lead ? future : open
    for (const h of from) {
      const last = stages.remaining(h).cost(h.at, h.line)
      const weights = new Float64Array(max + 1)
      const candidates = rides(h, r).map((m) => {
        const progress = stages.advance(h, m)
        const landed = !progress.left && progress.ticket && terminals.has(m.to)
        const debt = landed ? 0 : stages.remaining(progress).cost(m.to, m.line, m.deposit)
        const gain = Number.isFinite(last - debt) ? last - debt : 0
        const contact = progress.left < h.left
        const occupied = lead === 0 && r === round && m.path.some((n) => taken.has(n))
        const merit =
          Math.exp(Math.min(7, Math.max(-5, gain * 0.92))) *
          (!m.legs.length ? 0.38 : 1) *
          (contact ? 1.75 : 1) *
          (landed ? 3 : 1) *
          (occupied ? 0.12 : 1)
        weights[Math.max(1, m.cost)] += merit
        return { m, progress, merit, landed, contact }
      })
      for (let i = 2; i <= max; i++) weights[i] += weights[i - 1]
      let tail = 0
      for (let i = max; i >= 1; i--) weights[i] = tail += budgets[i - 1] / Math.max(1e-10, weights[i])
      for (const { m, progress, merit, landed, contact } of candidates) {
        const mass = h.mass * merit * weights[Math.max(1, m.cost)]
        if (mass < 0.00001) continue
        if (lead) {
          const n = lead === 1 ? 1 : 0.52
          if (lead === 1) add(next, m.to, 10 * mass)
          for (const at of m.path) add(cut, at, 3.7 * mass * n)
          add(cut, m.to, (landed ? 15 : contact ? 10 : 3.2) * mass * n)
        }
        // An active runner who could already have retired may instead have
        // taken another route. Do not leave their mass on a consumed gate.
        if (!landed && !(lead === 0 && r === round && taken.has(m.to)))
          out.push(start(m.to, m.line, progress, mass))
      }
    }
    return compact(out)
  }

  function predict(x: Player) {
    const last = s.sightings[x.id]
    const old = prior?.tracks?.[x.id]
    if (x.station) {
      const most = old?.[0]
      const progress = most ? { left: most.left, first: most.first, ticket: most.ticket } : base
      return [start(x.station, x.line, progress)]
    }
    if (old?.length && (!last || last.origin || last.round <= prior!.round!)) {
      const updated = advance(old, round)
      if (updated.length) return updated
    }
    if (last) {
      const age = Math.max(1, round - last.round + Number(!!last.origin))
      if (age <= 4) {
        let options = [start(last.station, last.line, last.origin ? origin : base)]
        for (let i = age - 1; i >= 0 && options.length; i--) options = advance(options, round - i)
        if (options.length) return options
      }
    }
    // Mid-game entry (e.g. a story scenario) can lack a departure or prior
    // observations. Build a broad prior over public corridors only.
    const early = round / s.settings.rounds < 0.46
    const sources = early
      ? [...map.runnerStarts, ...s.meetings, ...s.ops.checkpoints]
      : [...s.meetings, ...s.ops.checkpoints]
    const candidates: Hypothesis[] = []
    if (last) candidates.push(start(last.station, last.line, base, 0.12))
    for (const at of sources) {
      candidates.push(start(at, null, base, early ? 0.72 : 0.24))
      const field = stages.remaining(base)
      const path = field.trail(at, null, Math.ceil(die * 1.8))
      for (const n of path) if (!open.has(n)) candidates.push(start(n, null, base, 0.3))
    }
    for (const gate of stages.gates) {
      for (const at of graph.adjacent.get(gate) ?? [])
        candidates.push(start(at, null, { left: 0, ticket: true }, early ? 0.09 : 0.65))
    }
    return compact(
      candidates.filter((x) => !taken.has(x.at)),
      width * 2,
    )
  }

  // A single audited mixed return cannot be a visible person. Stealth may
  // still be present. Exclude such pings from the immediate pursuit set.
  const decoys = new Set<string>()
  const patrols = s.intel.patrols?.flatMap((frame) => frame.circles) ?? []
  const readings: Pick<
    ScanReport,
    'center' | 'radius' | 'round' | 'kind' | 'count' | 'heat' | 'mixed' | 'line'
  >[] = [...patrols, ...s.intel.reports.slice(-3)]
  const reports = readings.flatMap((r, i) => {
    const age = round - r.round
    // Do not count last round's evidence twice. Later teammates' reports
    // and a scan that ended our turn may have arrived after our last plan.
    const reportIndex = s.intel.reports.length - readings.length + i
    const processed = i < patrols.length || reportIndex < (prior?.reports ?? 0)
    if (age < 0 || age > 2 || (age > 0 && prior?.tracks && processed)) return []
    const area = new Set(coverage(map, r))
    const fake = r.heat === false || (r.count === 1 && r.mixed === true)
    if (!age && fake) for (const n of area) decoys.add(n)
    // Subtract signals already explained by a public reveal. Counts are
    // anonymous. A positive circle does not identify its center or a seat.
    const count = Math.max(
      0,
      r.count - Number(r.mixed === true) - (age ? 0 : [...identified].filter((n) => area.has(n)).length),
    )
    // A public arrest inside the original circle may explain the reading.
    // Never assume it does: an arrested cloaked player was not counted.
    const arrests =
      !age && !('hunterId' in r) ? (s.intel.checked?.arrests.filter((n) => area.has(n)).length ?? 0) : 0
    const residual = count > 0 ? Math.max(0.16, (count - arrests) / count) : 0
    const strength =
      fake || !count
        ? 0
        : ((r.heat || r.mixed === false ? 1 : r.mixed ? 0.55 : 0.78) * Math.min(2, count) * residual) /
          (1 + age)
    return [{ area, age, strength }]
  })
  for (const at of local)
    if (!identified.has(at) && (decoys.has(at) || taken.has(at) || identified.size === live.length))
      local.delete(at)
  const unknown = live.filter((x) => !x.station).length
  // After losing contact, keep a second, broader search front. Even an
  // efficient evader can change objectives, double back or wait in stealth.
  // The envelope follows actual express and interchange fares rather than
  // a circle in screen coordinates. Empty observations suppress, not erase.
  const blank = new Set(reports.flatMap((r) => (!r.age && !r.strength ? [...r.area] : [])))
  const fresh = new Set(
    reports.flatMap((r) =>
      !r.age && r.strength >= 0.3
        ? [...r.area].filter((at) => !taken.has(at) && !blank.has(at) && (!seen.has(at) || local.has(at)))
        : [],
    ),
  )
  const lost =
    unknown && !fresh.size && !local.size && !identified.size && prior?.lead?.stations.length
      ? prior.lead
      : undefined
  const recovery: Mass = new Map()
  if (lost) {
    const age = round - lost.round
    const radius = age * ((die + 1) / 2 + 0.55)
    for (const from of lost.stations) {
      const prices = publicFares(map, from, null, s.settings.transfer, Math.min(30, age * (die + 2)))
      let sum = 0
      const front: Mass = new Map()
      for (const [at, d] of prices) {
        if (taken.has(at)) continue
        const weight = Math.exp(-Math.abs(d - radius) / (1 + age * 0.72)) * (seen.has(at) ? 0.09 : 1)
        const interest = weight * (s.meetings.includes(at) || s.ops.checkpoints.includes(at) ? 1.5 : 1)
        sum += interest
        front.set(at, interest)
      }
      for (const [at, v] of front) {
        const w = v / (sum * lost.stations.length)
        add(recovery, at, w)
        add(current, at, 6 * w)
      }
    }
  }
  const forecasts = live.map(predict)
  // An anonymous hit must not teleport every hypothesized runner to it.
  // Divide the evidence by the prior likelihood of reaching this area.
  const shares = reports.map(({ area, strength }) => {
    if (!strength) return []
    const weights = forecasts.map((states, i) =>
      live[i].station ? 0 : states.reduce((n, h) => n + Number(area.has(h.at)) * h.mass, 0) + 0.045,
    )
    const sum = weights.reduce((a, b) => a + b, 0)
    return weights.map((w) => w / Math.max(0.01, sum))
  })
  for (const [i, x] of live.entries()) {
    const forecast = forecasts[i]
    for (const h of forecast) add(current, h.at, 12 * h.mass)
    if (x.station) {
      tracks[x.id] = forecast
      continue
    }
    const filtered: Hypothesis[] = forecast.map((h) => {
      let w = seen.has(h.at) && !local.has(h.at) ? 0.09 : 1
      for (const { area, age, strength } of reports)
        if (area.has(h.at)) w *= strength ? 1 + strength * 4 : age ? 0.7 : 0.12
      return { ...h, mass: h.mass * w }
    })
    function admit(at: string, factor: number) {
      if (taken.has(at) || identified.has(at)) return
      const nearest = forecast.find((h) => h.at === at)
      if (nearest) filtered.push({ ...nearest, mass: factor })
      else {
        // When a new reading falls outside the retained hypotheses, keep
        // both ways it could have been reached. A late detour must not reset
        // every contact and send pursuers back to a runner's departure.
        const probable = forecast[0]
        const stage = probable
          ? { left: probable.left, first: probable.first, ticket: probable.ticket }
          : base
        const met =
          stage.left > 0 &&
          s.meetings.includes(at) &&
          (!stage.first || distance(map, stage.first, at) >= s.gap)
        const checked = stage.ticket || s.ops.checkpoints.includes(at)
        const left = stage.left - Number(met)
        const ahead =
          round > count + 1 && (left > 0 || !checked) && !open.has(at)
            ? Math.min(0.78, (round - count - 1) * 0.14)
            : 0
        filtered.push(
          start(
            at,
            null,
            { left, first: left ? (met ? at : stage.first) : undefined, ticket: checked },
            factor * (1 - ahead),
          ),
        )
        if (ahead) filtered.push(start(at, null, { left: 0, ticket: true }, factor * ahead))
      }
    }
    for (const at of local) admit(at, 1.8 / unknown)
    for (const [at, w] of recovery) admit(at, (0.32 * w) / unknown)
    for (const [j, { area, age, strength }] of reports.entries()) {
      if (!strength) continue
      const plausible = [...area].filter(
        (at) => !taken.has(at) && !blank.has(at) && (!seen.has(at) || local.has(at)),
      )
      const w = (1.8 * strength * shares[j][i]) / Math.max(1, plausible.length)
      for (const at of area) {
        if (!blank.has(at) && (!seen.has(at) || local.has(at))) admit(at, w)
        if (age) for (const n of graph.adjacent.get(at) ?? []) admit(n, w * 0.34)
      }
    }
    tracks[x.id] = compact(filtered)
  }
  // Forecast two more turns, including traffic passing through junctions.
  for (const h of Object.values(tracks)) {
    const a = advance(h, round + 1, 1)
    if (round + 1 < s.settings.rounds) advance(a, round + 2, 2)
    // An officer many stops away cannot catch up to a prior reading.
    // Trace realistic downstream corridors to interchanges and open gates.
    for (const option of h) {
      const path = stages.remaining(option).trail(option.at, option.line, Math.min(18, die * 4))
      const confidence = fresh.has(option.at) || local.has(option.at) || identified.has(option.at) ? 1.8 : 1
      for (const [i, at] of path.entries()) {
        // The rail beyond a guard is already blocked. Reward walking up
        // the corridor toward the target, not falling back to its terminus.
        if (guards.has(at)) break
        const choke = future.has(at)
          ? 5
          : graph.hubs.has(at) || s.meetings.includes(at) || s.ops.checkpoints.includes(at)
            ? 3
            : 1
        add(corridors, at, option.mass * confidence * choke * Math.min(1, (i + 1) / die))
      }
    }
  }
  for (const { area, age, strength } of reports) {
    for (const at of area) {
      if (strength && unknown) {
        const n = (12 * strength) / Math.sqrt(Math.max(1, area.size))
        if (!blank.has(at)) add(current, at, n + (current.get(at) ?? 0) * strength)
        if (age) for (const other of graph.adjacent.get(at) ?? []) add(current, other, n * 0.25)
      } else if (current.has(at)) current.set(at, current.get(at)! * (age ? 0.7 : 0.1))
    }
  }
  for (const at of seen.keys()) if (!local.has(at)) current.set(at, (current.get(at) ?? 0) * 0.1)
  for (const at of taken) current.delete(at)
  for (const at of local) add(current, at, 16)
  for (const at of identified) add(current, at, 36)
  const urgency = (at: string) => Math.min(...stages.gates.map((n) => distance(map, n, at)))
  const leads = [...fresh].sort((a, b) => (current.get(b) ?? 0) - (current.get(a) ?? 0)).slice(0, 5)
  return {
    current,
    cut,
    next,
    identified,
    local,
    urgency,
    live: live.length,
    tracks,
    lost,
    leads,
    fresh,
    corridors,
  }
}
