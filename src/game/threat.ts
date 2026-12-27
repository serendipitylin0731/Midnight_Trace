import { roles } from './roles'
import { publicFares } from './planner'
import type { GameState } from './types'

export type Approach = { name: string; cost: number; close: boolean }
const known = new WeakMap<GameState, Map<string, Approach>>()

/** Use only the pursuers' always public position and line. Keep a short
 * margin beyond the base die for inspection, without promising safety. */
export function pursuit(s: GameState) {
  const cached = known.get(s)
  if (cached) return cached
  const result = new Map<string, Approach>()
  const { hunterDie, transfer } = s.settings
  for (const p of s.players) {
    if (p.side !== 'hunter') continue
    const options = publicFares(s.map, p.station, p.line, transfer, hunterDie + 3)
    for (const [to, cost] of options) {
      const best = result.get(to)
      if (!best || cost < best.cost)
        result.set(to, { cost, name: roles[p.role].name, close: cost <= hunterDie })
    }
  }
  known.set(s, result)
  return result
}
export function warningText(s: GameState, to: string) {
  const x = pursuit(s).get(to)
  return x?.close ? '预警 · ' + x.name + ' 基础 ' + x.cost + ' 点可达' : ''
}
