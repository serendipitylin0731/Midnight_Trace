import type { Post } from './junctions'
import { eligibleExits } from '../src/game/setup'
import { destinations } from '../src/game/planner'
import { exitGuardPolicy, type Agent } from '../src/game/ai'
import { legalMoves, visiblePlayers } from '../src/game/engine'
import type { GameState, Move, BoardMap } from '../src/game/types'

// Route estimates are shared topology only. Runners' actual spawns, skills,
// resources, dice, hidden locations and future movements never enter the bid.
export function feeTable(map: BoardMap, transfer: number) {
  const pool = eligibleExits(map)
  const entries = new Map<string, Record<string, number>>()
  const costs = (from: string) => {
    let row = entries.get(from)
    if (!row) {
      row = Object.fromEntries(
        destinations(map, from, null, pool, transfer).map(({ to, trip }) => [
          to,
          from === to ? 0 : (trip?.cost ?? Infinity),
        ]),
      )
      entries.set(from, row)
    }
    return row
  }
  const starts = map.runnerStarts.map(costs)
  const rank = Object.fromEntries(pool.map((gate) => [gate, Math.min(...starts.map((start) => start[gate]))]))
  return { costs, rank }
}
export function assignPosts(start: GameState, table: ReturnType<typeof feeTable>, count: number) {
  const targets = new Map<string, string>()
  const free = start.players.filter((p) => p.side === 'hunter')
  const gates = [...start.exits].sort((a, b) => table.rank[a] - table.rank[b])
  for (const gate of gates.slice(0, Math.min(free.length, count))) {
    const cost = (home: string) => table.costs(home)[gate]
    free.sort((a, b) => cost(a.station) - cost(b.station))
    targets.set(free.shift()!.id, gate)
  }
  return targets
}

export function sentries(
  start: GameState,
  table: ReturnType<typeof feeTable>,
  count: number,
  bots: Record<string, Agent>,
) {
  const posts = new Map<string, Post>()
  for (const [id, gate] of assignPosts(start, table, count)) posts.set(id, { station: gate, goals: [gate] })
  return postPolicies(start, bots, posts)
}
export function postPolicies(start: GameState, bots: Record<string, Agent>, posts: Map<string, Post>) {
  const policies = new Map<string, (state: GameState) => Move>()
  for (const [id, { station: gate, goals }] of posts) {
    const unit = start.players.find((p) => p.id === id)!
    const hold = exitGuardPolicy({ ...start, players: [unit], exits: [gate] })
    // Other hunters keep searching. A sentry may leave to make an immediate
    // visible capture. If the exit has been used, switch to ordinary pursuit.
    policies.set(id, (s: GameState) => {
      if (!goals.some((n) => s.exits.includes(n))) return bots[id].chooseMove(s)
      const visible = visiblePlayers(s, 'hunter').filter((p) => p.side === 'runner')
      if (visible.length) {
        const capture = legalMoves(s).find((m) => visible.some((p) => m.path.includes(p.station)))
        if (capture) return capture
      }
      return hold(s)
    })
  }
  return policies
}
