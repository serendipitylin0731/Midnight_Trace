import { distance } from '../rail'
import type { GameState, Move } from '../types'
import type { Hypothesis } from './memory'
import { afterStep, routeField, type Field, type Goal } from './railCost'

export type Progress = Pick<Hypothesis, 'left' | 'first' | 'ticket'>

// A route tree with the actual arrival line at each milestone. Being on a
// validator is different from stopping for a contact. Either can come first.
export function mission(
  s: GameState,
  hazard?: ReadonlyMap<string, number>,
  exitPenalty: (at: string) => number = () => 0,
) {
  const field = routeField(s, 'runner')
  const gates = afterStep(s)
  const checkpoints = new Set(s.ops.checkpoints)
  const meetings = new Set(s.meetings)
  const memo = new Map<string, Field>()
  function remaining({ left, first, ticket }: Progress): Field {
    const stamp = s.map.mode === 'relay' && !ticket
    const key = [left, left === 1 ? first : '', Number(stamp)].join('|')
    const prior = memo.get(key)
    if (prior) return prior
    const goals: Goal[] = []
    if (!left && !stamp) {
      for (const at of gates) {
        const extra = exitPenalty(at)
        goals.push({ at, finish: () => extra })
      }
    }
    if (left) {
      for (const at of meetings) {
        if (first && distance(s.map, first, at) < s.gap) continue
        const onward = remaining({ left: left - 1, first: at, ticket })
        goals.push({ at, finish: (line) => 1.65 + onward.cost(at, line) })
      }
    }
    if (stamp) {
      const onward = remaining({ left, first, ticket: true })
      for (const at of checkpoints) goals.push({ at, finish: (line) => 0.2 + onward.cost(at, line) })
    }
    const result = field(goals, hazard)
    memo.set(key, result)
    return result
  }
  function advance(p: Progress, m: Move): Progress {
    const contact =
      p.left > 0 &&
      !!m.path.length &&
      meetings.has(m.to) &&
      (!p.first || distance(s.map, p.first, m.to) >= s.gap)
    const left = p.left - Number(contact)
    return {
      left,
      first: left > 0 ? (contact ? m.to : p.first) : undefined,
      ticket: p.ticket || s.map.mode !== 'relay' || m.path.some((n) => checkpoints.has(n)),
    }
  }
  return { remaining, advance, gates }
}
