import { availableMeetings, meetingGoal, needsStamp, willEscape } from '../operations'
import { publicFares } from '../planner'
import { distance, isInterchange, network } from '../rail'
import { nearStations } from '../sight'
import { onBoard } from '../score'
import type { GameState, Move } from '../types'
import { afterStep, routeField, type Field, type Goal } from './railCost'

type Risk = { plain: number; covert: number; exposed: number }
const combine = (a: number, b: number) => a + (1 - a) * b

// No private hands, cooldowns, actual rolls or future random effects.
// A pursuer can catch in transit even if the runner is invisible. Concealment
// only reduces the chance that someone chooses that particular itinerary.
function danger(s: GameState) {
  const risk = new Map<string, Risk>(),
    tax = new Map<string, number>()
  const die = s.settings.hunterDie
  for (const h of s.players) {
    if (h.side !== 'hunter' || !onBoard(h) || !h.station) continue
    const near = nearStations(s.map, h)
    const modifier = s.settings.transfer + Number(s.ops.now?.id === 'gates')
    const reach = publicFares(s.map, h.station, h.line, modifier, die + 3)
    for (const [at, d] of reach) {
      if (!d) {
        tax.set(at, 11)
        continue
      }
      const prob = Math.min(
        1,
        Math.max(0, (die + 1 - d) / die) + [0.18, 0.09, 0.04, 0.01][Math.min(3, Math.max(0, d - die))],
      )
      const stop = risk.get(at) ?? { plain: 0, covert: 0, exposed: 0 }
      const transit = (network(s.map).adjacent.get(at)?.size ?? 0) >= 3 || s.meetings.includes(at)
      const blind = prob * (transit ? 0.25 : 0.12)
      stop.plain = combine(stop.plain, near.has(at) ? prob : blind)
      stop.exposed = combine(stop.exposed, prob)
      stop.covert = combine(stop.covert, blind * (near.has(at) ? 0.82 : 0.55))
      risk.set(at, stop)
      if (!tax.has(at) || tax.get(at)! < 10) tax.set(at, 0.85 * stop.plain + 0.3 * stop.exposed)
    }
  }
  return { risk, tax }
}

// Fold the remaining contacts, the minimum gap between the two, ticket
// validation and the exit into a short dynamic program. Exits are single-use.
// Reservations are inferred from visible positions, never shared plans.
export function escapePlan(s: GameState) {
  const actor = s.players[s.turn],
    count = meetingGoal(s)
  const left = Math.max(0, count - actor.visits.length)
  const remaining = s.settings.rounds - s.round
  const stamp = needsStamp(s, actor)
  const available = new Set(availableMeetings(s, actor))
  const field = routeField(s, 'runner')
  const { risk, tax } = danger(s)
  const team = s.players.filter((p) => p.side === 'runner' && onBoard(p) && p.id !== actor.id && p.station)
  const terminal = afterStep(s).map((at) => {
    const friend = team.some(
      (p) =>
        distance(s.map, p.station, at) <= 3 &&
        distance(s.map, p.station, at) < distance(s.map, actor.station, at),
    )
    const switching = s.ops.shift?.closing.includes(at) && s.ops.shift.round <= s.round + 2
    const extra = Number(friend) * 3.7 + (switching ? 3.4 : 0) + Number(tax.get(at) === 11) * 9
    return { at, finish: () => extra }
  })
  const plans = new Map<string, Field>()
  function finish(n: number, first: string | undefined, pending: boolean): Field {
    const key = n + '|' + (n === 1 ? (first ?? '') : '') + '|' + Number(pending)
    const found = plans.get(key)
    if (found) return found
    const goals: Goal[] = []
    if (!n && !pending) goals.push(...terminal)
    if (n) {
      for (const at of s.meetings) {
        if (first && distance(s.map, at, first) < s.gap) continue
        const onward = finish(n - 1, at, pending)
        // A meeting forces a full stop. Starting the next leg at the same
        // interchange does not reset its platform or avoid a transfer fee.
        goals.push({ at, finish: (line) => 1.9 + onward.cost(at, line) })
      }
    }
    if (pending) {
      const onward = finish(n, first, false)
      for (const at of s.ops.checkpoints) goals.push({ at, finish: (line) => 0.4 + onward.cost(at, line) })
    }
    const plan = field(goals, tax)
    plans.set(key, plan)
    return plan
  }
  const current = finish(left, actor.visits[0], stamp)
  const reference = current.cost(actor.station, actor.line, actor.prepaid)
  const urgency =
    remaining <= 2 ? 1 : Math.min(1, reference / ((remaining + 1) * ((s.settings.runnerDie + 1) / 2 + 0.6)))
  return (state: GameState, m: Move) => {
    if (willEscape(state, actor, m)) return 10000 - m.cost * 0.01
    const met = m.path.length > 0 && available.has(m.to)
    const validated = stamp && m.path.some((n) => s.ops.checkpoints.includes(n))
    const rest = finish(left - Number(met), met ? m.to : actor.visits[0], stamp && !validated)
    const prepaid = m.legs.length ? 0 : (actor.prepaid ?? 0) + (m.deposit ?? 0)
    const debt = rest.cost(m.to, m.line, prepaid)
    const part =
      state.mods.cloak ||
      (actor.role === 'scout' && s.round === 2 && !state.usedCard) ||
      (state.afters.includes('grace') && !isInterchange(s.map, m.to)) ||
      state.devices.some((d) => d.side === 'runner' && d.kind === 'mist' && m.path.includes(d.station))
    const visibility = state.mods.expose ? 'exposed' : part ? 'covert' : 'plain'
    const danger = risk.get(m.to)?.[visibility] ?? 0
    const dangerCost = danger * (16 - 6 * urgency) + Number(danger > 0.97) * 7
    const detected = state.mods.expose ? 1.65 : 0
    const crowd = team.some((p) => distance(s.map, p.station, m.to) <= 1) ? 0.4 : 0
    const idle = !m.legs.length && !m.deposit ? 0.57 : 0
    const backtrack = !met && !validated && m.to !== actor.station && m.to === actor.previous?.from
    const hurry = remaining > 0 && remaining <= 2 && debt <= remaining * s.settings.runnerDie + 0.4 ? 1.35 : 0
    return (
      -Math.min(1000, debt) -
      dangerCost -
      (backtrack && actor.previous?.reversed ? 2.8 : 0) -
      detected -
      crowd -
      idle +
      hurry +
      Number(met) * 0.6 +
      Number(validated) * 0.8
    )
  }
}
