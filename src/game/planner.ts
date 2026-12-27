import { sameLine } from './engine'
import type { BoardMap } from './types'

export interface Journey {
  stops: string[]
  cost: number
  legs: { line: string; from: string; to: string; steps: number }[]
}

// The route adviser receives the public graph only. It cannot route around a
// hidden player. A vertex represents a specific arrival line at a station.
export function plan(
  map: BoardMap,
  from: string,
  current: string | null,
  to: string,
  modifier: number,
): Journey | null {
  if (!map.stations[from] || !map.stations[to] || from === to) return null
  const lines = new Map<string, BoardMap['lines']>()
  for (const line of map.lines)
    for (const n of line.stops) {
      const options = lines.get(n) ?? []
      options.push(line)
      lines.set(n, options)
    }
  type Visit = { at: string; line: string | null; cost: number; changes: number; prev?: Visit }
  const queue: Visit[] = [{ at: from, line: current, cost: 0, changes: 0 }]
  const key = (v: Visit) => v.at + '|' + v.line
  const best = new Map([[key(queue[0]), queue[0]]])
  let goal: Visit | undefined
  const compare = (a: Visit, b: Visit) => a.cost - b.cost || a.changes - b.changes
  for (let i = 0; i < queue.length; i++) {
    const prev = queue[i]
    if (best.get(key(prev)) !== prev || (goal && prev.cost >= goal.cost)) continue
    for (const { id, stops, loop } of lines.get(prev.at) ?? []) {
      const change = prev.line !== null && !sameLine(id, prev.line)
      const fee = change ? Math.max(1, (map.stations[prev.at][3] ?? 1) + modifier) : 0
      const idx = stops.indexOf(prev.at)
      for (const next of [idx - 1, idx + 1]) {
        const at = stops[loop ? (next + stops.length) % stops.length : next]
        if (!at) continue
        const v: Visit = {
          at,
          line: id,
          cost: prev.cost + 1 + fee,
          changes: prev.changes + Number(change),
          prev,
        }
        const old = best.get(key(v))
        if (old && compare(old, v) <= 0) continue
        if (at === to && (!goal || compare(v, goal) < 0)) goal = v
        best.set(key(v), v)
        queue.push(v)
      }
    }
  }
  if (!goal) return null
  const chain: Visit[] = []
  for (let v: Visit | undefined = goal; v?.prev; v = v.prev) chain.push(v)
  const legs: Journey['legs'] = []
  const stops = [from]
  for (const v of chain.reverse()) {
    const previous = legs.at(-1)
    if (
      previous &&
      sameLine(previous.line, v.line!) &&
      lines.get(previous.from)!.some((l) => l.id === v.line)
    ) {
      previous.steps++
      previous.to = v.at
      previous.line = v.line!
    } else legs.push({ from: v.prev!.at, to: v.at, line: v.line!, steps: 1 })
    stops.push(v.at)
  }
  return { cost: goal.cost, stops, legs }
}
