import { abilities, canCast } from '../abilities'
import { cards } from '../cards'
import { canUseCard } from '../engine'
import { meetingGoal, needsStamp, willEscape } from '../operations'
import { legalRoutes } from '../planner'
import { patrolRate } from '../patrol'
import { distance, isInterchange, network, sameLine } from '../rail'
import { nearStations } from '../sight'
import { onBoard } from '../score'
import type { GameState, Move } from '../types'
import { forecastRoll, preview, publicReach, travelKey } from './forecast'
import { mission, type Progress } from './mission'
import { previousTurn, type RouteValue, type SeatMemory } from './memory'

type Risk = { plain: number; covert: number; exposed: number }
const combine = (a: number, b: number) => a + (1 - a) * b

// A hunter can catch in transit even when a runner is invisible. A hidden
// runner is still vulnerable to a blind patrol along a likely exit corridor.
function danger(s: GameState) {
  const risks = new Map<string, Risk>()
  const tax = new Map<string, number>()
  // A runner knows the published coverage rate, never the patrol seed,
  // centers or actual readings. A circle narrows a search without
  // identifying a station, so only a fraction of exposed risk applies.
  const rate = patrolRate(s.map)
  for (const [i, h] of s.players.entries()) {
    if (h.side !== 'hunter' || !onBoard(h) || !h.station) continue
    const near = nearStations(s.map, h)
    for (const [at, { chance, fare }] of publicReach(s, i)) {
      if (!fare) {
        tax.set(at, 11)
        continue
      }
      const risk = risks.get(at) ?? { plain: 0, covert: 0, exposed: 0 }
      const transit = (network(s.map).adjacent.get(at)?.size ?? 0) >= 3 || s.meetings.includes(at)
      const blind = chance * (transit ? 0.27 : 0.13)
      const reported = blind + (chance - blind) * rate * (s.map.compact ? 0.36 : 0.24)
      risk.plain = combine(risk.plain, near.has(at) ? chance : reported)
      risk.exposed = combine(risk.exposed, chance)
      risk.covert = combine(risk.covert, blind * (near.has(at) ? 0.82 : 0.55))
      risks.set(at, risk)
      if ((tax.get(at) ?? 0) < 10) tax.set(at, 0.94 * risk.plain + 0.28 * risk.exposed)
    }
  }
  return { risks, tax }
}

function concealed(t: GameState, m: Move) {
  const p = t.players[t.turn]
  return (
    t.mods.cloak ||
    (p.role === 'scout' && t.round === 2 && !t.usedCard) ||
    (t.afters.includes('grace') && !isInterchange(t.map, m.to)) ||
    t.devices.some((d) => d.side === 'runner' && d.kind === 'mist' && m.path.includes(d.station))
  )
}

// Project a possible next departure. Don't execute the move on an imagined
// referee state: that could reveal an event, hidden device or future draw.
function departure(t: GameState, m: Move, progress: Progress, exits: string[]) {
  const p = t.players[t.turn]
  const changed = m.legs.length > 1 || !!(p.line && m.line && !sameLine(p.line, m.line))
  const hub = isInterchange(t.map, m.to)
  let bonus = p.bonus,
    ready = p.ready
  for (const effect of t.afters) {
    if (effect === 'reserve') bonus += Math.min(2, t.points - m.cost)
    if (effect === 'refund' && changed) bonus++
    if (effect === 'straight' && !changed && m.path.length >= 3) bonus++
    if (effect === 'junction' && hub && m.path.length) bonus++
    if (effect === 'loot' && m.path.length && t.chances.includes(m.to)) bonus++
    if (effect === 'cool' && hub && m.path.length) ready--
  }
  const actor = {
    ...p,
    station: m.to,
    line: m.line,
    bonus: Math.min(3, bonus),
    ready,
    ticket: progress.ticket,
    visits: progress.left < meetingGoal(t) - p.visits.length ? [...p.visits, m.to] : p.visits,
    prepaid: m.legs.length ? 0 : (p.prepaid ?? 0) + (m.deposit ?? 0),
    revealed: !!t.mods.expose,
    previous: {
      from: p.station,
      changed,
      played: !!t.usedCard,
      stops: m.path.length,
      die: t.die,
      found: t.chances.includes(m.to),
      scanned: false,
      locked: false,
    },
  }
  const players = t.players.slice()
  players[t.turn] = actor
  const now = t.ops.next?.round === t.round + 1 ? t.ops.next : null
  const shift = t.ops.shift?.round === t.round + 1 ? null : t.ops.shift
  return { ...t, players, round: t.round + 1, exits, ops: { ...t.ops, now, next: null, shift } }
}

export function escapeStrategy(s: GameState, memory?: SeatMemory) {
  const p = s.players[s.turn]
  const prior = previousTurn(s, memory)
  const start: Progress = {
    left: Math.max(0, meetingGoal(s) - p.visits.length),
    first: p.visits[0],
    ticket: !needsStamp(s, p),
  }
  const rounds = s.settings.rounds - s.round
  const { risks, tax } = danger(s)
  const team = s.players.filter((q) => q.side === 'runner' && onBoard(q) && q.id !== p.id && q.station)
  const plan = mission(s, tax, (at) => {
    const friends = team.some(
      (q) =>
        distance(s.map, q.station, at) <= 3 &&
        distance(s.map, q.station, at) < distance(s.map, p.station, at),
    )
    const closing = s.ops.shift?.closing.includes(at) && s.ops.shift.round <= s.round + 2
    return Number(friends) * 4 + (closing ? 4 : 0) + Number(tax.get(at) === 11) * 9
  })
  const reference = plan.remaining(start).cost(p.station, p.line, p.prepaid)
  const urgency =
    rounds <= 2 ? 1 : Math.min(1, reference / ((rounds + 1) * ((s.settings.runnerDie + 1) / 2 + 0.6)))
  const futures = new Map<string, { odds: number; gain: number }>()
  function forecast(t: GameState, m: Move, progress: Progress, debt: number) {
    const future = departure(t, m, progress, plan.gates)
    const a = future.players[t.turn]
    const key = [
      a.station,
      a.line,
      a.prepaid,
      a.bonus,
      a.ready,
      a.savedPass,
      a.hand.join(','),
      a.shield,
      a.revealed,
      progress.first,
      progress.left,
      progress.ticket,
      a.previous?.changed,
      a.previous?.stops,
      a.previous?.played,
      a.previous?.die,
    ].join('|')
    const cached = futures.get(key)
    if (cached) return cached
    const n = t.settings.runnerDie
    const seen = new Map<string, { finish: boolean; gain: number }>()
    let hits = 0,
      total = 0
    function nextLeg(view: GameState) {
      const k = travelKey(view)
      const old = seen.get(k)
      if (old) return old
      const outcomes = legalRoutes(view, view.players.filter(onBoard))
      let finish = false,
        gain = -Infinity
      for (const step of outcomes) {
        if (willEscape(view, a, step)) {
          finish = true
          break
        }
        const stage = plan.advance(progress, step)
        const change = step.legs.length ? 0 : (a.prepaid ?? 0) + (step.deposit ?? 0)
        const rest = plan.remaining(stage).cost(step.to, step.line, change)
        const risk = risks.get(step.to)?.plain ?? 0
        const improvement = Math.min(debt, 80) - Math.min(rest, 80) - 2.2 * risk
        gain = Math.max(gain, improvement)
      }
      const result = { finish, gain: finish ? Math.min(6, debt) : Math.max(-2, gain) }
      seen.set(k, result)
      return result
    }
    // Holding opponents at their public positions, enumerate every base
    // roll with and without one known, deterministic movement resource.
    for (let d = 1; d <= n; d++) {
      const rolled = forecastRoll(future, d)
      let outcome = nextLeg(rolled)
      if (!outcome.finish && (rounds <= 1 || debt <= n + 5 || outcome.gain < 1)) {
        const preparation = [
          ...(canCast(rolled) ? [null] : []),
          ...new Set(a.hand.filter((id) => canUseCard(rolled, id))),
        ]
        for (const id of preparation) {
          const effect = id ? cards[id].effect : abilities[a.ability].effect
          if (
            effect.rollChance ||
            effect.dice === 'best' ||
            !(
              effect.dice ||
              effect.points ||
              effect.pass ||
              effect.discount ||
              effect.stride ||
              effect.connector
            )
          )
            continue
          const option = nextLeg(preview(rolled, effect, id))
          if (option.finish || option.gain > outcome.gain) outcome = option
          if (outcome.finish) break
        }
      }
      hits += Number(outcome.finish)
      total += outcome.gain
    }
    const result = { odds: hits / n, gain: total / n }
    futures.set(key, result)
    return result
  }

  function assess(t: GameState, m: Move, extend = false): RouteValue {
    if (willEscape(t, p, m))
      return { value: 10000 - m.cost * 0.01, decisive: true, intent: { action: '立即撤离', target: m.to } }
    const after = plan.advance(start, m)
    const met = after.left < start.left
    const stamped = !start.ticket && after.ticket
    const credit = m.legs.length ? 0 : (p.prepaid ?? 0) + (m.deposit ?? 0)
    const remaining = plan.remaining(after)
    const debt = remaining.cost(m.to, m.line, credit)
    const target = remaining.goal(m.to, m.line)
    const visible = t.mods.expose ? 'exposed' : concealed(t, m) ? 'covert' : 'plain'
    const risk = risks.get(m.to)?.[visible] ?? 0
    const penalty = risk * (16 - 6 * urgency) + Number(risk > 0.965) * 7
    const crowded = team.some((q) => distance(s.map, q.station, m.to) <= 1)
    const hold = !m.legs.length && !m.deposit
    const reverse = !met && !stamped && m.to !== p.station && m.to === p.previous?.from
    const repeat = reverse ? (p.previous?.reversed ? 3.25 : 0.6) : prior?.trail?.includes(m.to) ? 0.7 : 0
    const continuity = prior?.intent?.target === target && !hold && !reverse
    const future = extend && rounds > 0 ? forecast(t, m, after, debt) : undefined
    // If a meeting is still missing with only one move left it is already
    // too late. In the last two turns favor a viable escape over hiding.
    const deadline = rounds > 0 && after.left >= rounds
    let value =
      -Math.min(1000, debt) -
      penalty -
      repeat -
      (t.mods.expose ? 1.7 : 0) -
      (crowded ? 0.55 : 0) -
      (hold ? (p.previous?.stops === 0 ? 3 : 1.1) : 0) +
      Number(continuity) * 0.62 +
      Number(met) * 1.05 +
      Number(stamped) * 1.15 -
      (deadline ? 24 : 0)
    if (future)
      value +=
        Math.min(5, future.gain) * 0.43 +
        future.odds * (1 - risk) * (rounds === 1 ? 64 : rounds === 2 ? 14 : 6)
    const action = met
      ? stamped
        ? '验票并联络'
        : '停站联络'
      : stamped
        ? '途经验票'
        : m.deposit
          ? '预付换乘'
          : !m.path.length && m.legs.length
            ? '原站换乘'
            : hold
              ? '避险待命'
              : target && s.ops.checkpoints.includes(target)
                ? '前往验票'
                : after.left
                  ? '接近联络站'
                  : '靠近出口'
    const note = future?.odds
      ? '按现有封锁，下轮有' +
        Math.round(future.odds * s.settings.runnerDie) +
        '/' +
        s.settings.runnerDie +
        '种骰面可撤离'
      : undefined
    return {
      value,
      decisive: false,
      intent: { action, target, note },
      risk,
      nextExit: future?.odds,
      approach: reference - debt,
    }
  }
  return { assess }
}

export function escapePlan(s: GameState) {
  const { assess } = escapeStrategy(s)
  return (t: GameState, m: Move) => assess(t, m).value
}
