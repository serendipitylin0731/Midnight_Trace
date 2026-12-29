import type { GameState, Move } from '../game/types'
import { scanBreakdown } from '../game/intel'

// A sweep gets a separate frame before any movement, so the replay can
// show the covered area and the route without cropping either one.
export interface Footage {
  origins: string[]
  retired?: number[]
  steps: TravelStep[]
}
export interface TravelStep {
  scan?: number
  debrief?: ReturnType<typeof scanBreakdown>
  meeting?: boolean
  deposit?: number
  turn: number
  round: number
  stops: string[]
  lines: string[]
  out?: number
  escaped?: boolean
  gates?: string[]
}
export function recordTrip(
  history: Footage | undefined,
  s: GameState,
  next: GameState,
  move?: Move,
): Footage | undefined {
  if (!history || next === s) return history
  const i = s.turn,
    p = s.players[i],
    arrived = next.players[i]
  let steps = history.steps
  let step: TravelStep
  let report: TravelStep | undefined
  if (next.intel.reports.length > s.intel.reports.length) {
    const scan = s.intel.reports.length
    report = {
      turn: i,
      round: s.round,
      stops: [p.station],
      lines: [],
      scan,
      debrief: scanBreakdown(s, next.intel.reports[scan]),
    }
  }
  if (move) {
    // Automated seats commit their scan and route in one transition.
    if (report) steps = [...steps, report]
    const visit = arrived.stats.stops - p.stats.stops
    const lines: string[] = []
    let distance = 0
    for (const leg of move.legs) {
      if (distance >= visit && leg.steps) break
      lines.push(leg.line)
      distance += leg.steps
    }
    const out = next.players.findIndex((q, k) => q.captured && !s.players[k].captured)
    step = { turn: i, round: s.round, stops: [p.station, ...move.path.slice(0, visit)], lines }
    if (arrived.visits.length > p.visits.length) step.meeting = true
    if (move.deposit) step.deposit = move.deposit
    if (out >= 0) step.out = out
  } else if (report) step = report
  else {
    // An encounter choice completes the previous movement; it isn't a turn.
    const previous = steps.at(-1)
    if (s.phase !== 'choice' || previous?.turn !== i || previous.round !== s.round) return history
    step = { ...previous }
    steps = steps.slice(0, -1)
  }
  if (arrived.escaped) step.escaped = true
  if (next.exits.length !== s.exits.length || next.exits.some((n, k) => s.exits[k] !== n))
    step.gates = next.exits
  return { ...history, steps: [...steps, step] }
}
export function frameAt(history: Footage, initial: string[], through: number) {
  const positions: (string | null)[] = history.origins.slice()
  for (const i of history.retired ?? []) positions[i] = null
  let gates = initial
  for (let i = 0; i <= through && i < history.steps.length; i++) {
    const step = history.steps[i]
    positions[step.turn] = step.escaped ? null : step.stops.at(-1)!
    if (step.out !== undefined) positions[step.out] = null
    if (step.gates) gates = step.gates
  }
  return { positions, gates }
}
export function usableFootage(history: Footage | undefined, s: GameState): history is Footage {
  const count = s.players.length
  const person = (i: number) => Number.isInteger(i) && i >= 0 && i < count
  const locations = (a: string[]) =>
    Array.isArray(a) && a.every((n) => typeof n === 'string' && Object.hasOwn(s.map.stations, n))
  if (
    !history ||
    (history.retired !== undefined && (!Array.isArray(history.retired) || !history.retired.every(person))) ||
    !locations(history.origins) ||
    history.origins.length !== count ||
    !Array.isArray(history.steps) ||
    history.steps.length > count * s.settings.rounds + s.intel.reports.length
  )
    return false
  const positions = history.origins.slice()
  return history.steps.every((t) => {
    if (
      !t ||
      !person(t.turn) ||
      !Number.isInteger(t.round) ||
      t.round < 1 ||
      t.round > s.round ||
      (t.out !== undefined && !person(t.out)) ||
      (t.scan !== undefined &&
        (!Number.isInteger(t.scan) ||
          s.intel.reports[t.scan]?.hunterId !== s.players[t.turn].id ||
          s.intel.reports[t.scan]?.round !== t.round)) ||
      (t.debrief !== undefined &&
        (!t.debrief ||
          t.scan === undefined ||
          ![t.debrief.visible, t.debrief.cloaked, t.debrief.decoys].every(
            (n) => Number.isInteger(n) && n >= 0,
          ) ||
          t.debrief.visible + t.debrief.cloaked > s.settings.runners ||
          t.debrief.visible + t.debrief.decoys !== s.intel.reports[t.scan].count)) ||
      !locations(t.stops) ||
      (t.meeting !== undefined &&
        (t.meeting !== true ||
          s.players[t.turn].side !== 'runner' ||
          !s.meetings.includes(t.stops.at(-1)!))) ||
      t.stops[0] !== positions[t.turn] ||
      !Array.isArray(t.lines) ||
      (t.deposit !== undefined &&
        (!Number.isInteger(t.deposit) || t.deposit < 1 || t.deposit > 12 || t.lines.length > 0)) ||
      t.lines.some((id) => !s.map.lines.some((l) => l.id === id)) ||
      (t.gates !== undefined && !locations(t.gates))
    )
      return false
    positions[t.turn] = t.stops.at(-1)!
    return true
  })
}
