import { sameLine } from '../src/game/rail'
import { createAgents, exitGuardPolicy, takeTurn, clearRouteCache } from '../src/game/ai'
import { draftLineup } from '../src/game/lineup'
import { createGame } from '../src/game/engine'
import { roles } from '../src/game/roles'
import { evidence } from '../src/game/evidence'
import { score } from '../src/game/score'
import type { BoardMap, Settings, GameState } from '../src/game/types'
import { rode } from './trips'
export function ci(w: number, n: number) {
  const p = w / n,
    z = 1.96
  const a = p + (z * z) / (2 * n),
    b = z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)
  return [a - b, a + b].map((v) => ((v * 100) / (1 + (z * z) / n)).toFixed(1)).join('–')
}
export interface Series {
  n: number
  seed: number
  strategy: string
  idle?: string
  draft?: boolean
  overrides?: Partial<Settings>
}
export function batch(map: BoardMap, args: Series) {
  const { seed, n, strategy, overrides } = args
  const settings = { ...map.settings, ...overrides }
  const completed = Array<number>(settings.runners + 1).fill(0)
  let wins = 0,
    draws = 0,
    early = 0,
    timeouts = 0,
    total = 0,
    escaped = 0,
    stops = 0,
    transfers = 0,
    probes = 0,
    items = 0,
    skills = 0,
    locks = 0,
    actions = 0,
    activeRounds = 0,
    firstLoss = 0,
    secondLoss = 0,
    firstEscape = 0,
    secondEscape = 0,
    journeys = 0,
    finds = 0
  const roster: Record<string, { n: number; wins: number; escaped: number; used: number; catches: number }> =
    {}
  const techniques: Record<string, { n: number; wins: number; uses: number }> = {}
  const pairs: Record<string, { n: number; wins: number }> = {}
  const plays: Record<string, number> = {},
    stories: Record<string, number> = {}
  const events: Record<string, number> = {},
    incidents: Record<string, number> = {}
  const sensors = Array.from({ length: settings.hunters }, () => ({
    turns: 0,
    reports: 0,
    known: 0,
    unique: 0,
    veiled: 0,
    inferredVeiled: 0,
  }))
  // Audit after a decision is committed. The policy cannot see the comparison
  // with the referee's true locations, even when the check fails.
  function audit(s: GameState) {
    const seat = sensors[s.turn - settings.runners]
    seat.turns++
    const clues = evidence(s, 'hunter')
    for (const { id, exact, candidates } of clues) {
      const target = s.players.find((q) => q.id === id)!
      if (!candidates.includes(target.station)) throw Error(map.id + ' 探测排除真实站点')
      seat.reports++
      seat.known += Number(!!exact)
      seat.unique += Number(candidates.length === 1)
      seat.veiled += Number(target.hidden)
      seat.inferredVeiled += Number(target.hidden && candidates.length === 1)
    }
  }
  const durations = Array<number>(settings.rounds + 1).fill(0)
  const orbital = { runner: { games: 0, rides: 0 }, hunter: { games: 0, rides: 0 } }
  const gates: Record<string, number> = {},
    uses: Record<string, number> = {}
  const gatePoints: Record<string, number> = {}
  let deposits = 0,
    redeemed = 0
  for (let i = 0; i < n; i++) {
    const gameSeed = (seed + Math.imul(0x9e3779b1, i)) >>> 0
    let s = createGame(map, args.draft ? draftLineup(settings, gameSeed) : settings, gameSeed)
    const bots = createAgents(s)
    const post = strategy === 'base' ? null : exitGuardPolicy(s, strategy === 'central')
    for (const e of s.exits) gates[e] = (gates[e] ?? 0) + 1
    const inspect = (s: GameState) => {
      const decision = bots[s.players[s.turn].id].chooseMove(s)
      audit(s)
      return decision
    }
    let turns = 0
    const aboard = { runner: false, hunter: false }
    while (!s.winner) {
      if (++turns > s.players.length * settings.rounds) throw Error('行动数超出回合上限')
      const p = s.players[s.turn]
      const { step, next, played, story } = takeTurn(
        s,
        bots[p.id],
        p.side === 'hunter' ? (post ?? (args.draft && map.mode === 'full' ? inspect : undefined)) : undefined,
        p.id === args.idle,
      )
      if (played) plays[played] = (plays[played] ?? 0) + 1
      if (step.deposit) deposits++
      if (
        p.prepaid &&
        step.legs.length &&
        next.players[s.turn].stats.changes > p.stats.changes &&
        p.line &&
        !sameLine(step.legs[0].line, p.line)
      )
        redeemed++
      if (story) stories[story] = (stories[story] ?? 0) + 1
      const stopsTravelled = next.players[s.turn].stats.stops - p.stats.stops
      if (step.legs.length > 1 && stopsTravelled > step.legs[0].steps) transfers++
      if (stopsTravelled) journeys++
      if (map.mode === 'orbit' && rode(step.legs, stopsTravelled, '星环')) {
        orbital[p.side].rides++
        if (!aboard[p.side]) orbital[p.side].games++
        aboard[p.side] = true
      }
      if (next.round !== s.round && next.ops.now) {
        const id = next.ops.now.id
        incidents[id] = (incidents[id] ?? 0) + 1
      }
      s = next
    }
    for (const row of s.logs) if (row.eventId) events[row.eventId] = (events[row.eventId] ?? 0) + 1
    actions += turns
    for (const p of s.players) {
      const tally = (roster[p.role] ??= { n: 0, wins: 0, escaped: 0, used: 0, catches: 0 })
      const ability = (techniques[p.ability] ??= { n: 0, wins: 0, uses: 0 })
      ability.n++
      ability.wins += Number(s.winner === p.side)
      ability.uses += p.stats.skills
      if (p.partner) {
        const key = [roles[p.role].org, roles[p.partner].org].sort().join('+')
        const pair = (pairs[key] ??= { n: 0, wins: 0 })
        pair.n++
        pair.wins += Number(s.winner === p.side)
      }
      if (p.side === 'runner') {
        activeRounds += p.retiredAt || s.round
        if (p.retiredAt === 2) {
          secondLoss += Number(p.captured)
          secondEscape += Number(p.escaped)
        }
        if (p.retiredAt === 1) {
          firstLoss += Number(p.captured)
          firstEscape += Number(p.escaped)
        }
      }
      finds += p.stats.finds
      tally.n++
      tally.wins += Number(s.winner === p.side)
      tally.escaped += Number(p.escaped)
      tally.used += p.stats.skills
      tally.catches += p.stats.catches
      stops += p.stats.stops
      probes += p.stats.probes
      items += p.stats.cards
      skills += p.stats.skills
      locks += p.stats.locks
      if (p.escaped) uses[p.station] = (uses[p.station] ?? 0) + 1
    }
    const r = score(s)
    completed[r.escaped]++
    escaped += r.escaped
    total += s.round
    durations[s.round]++
    if (r.active) timeouts++
    if (s.round <= 2) early++
    if (s.winner === 'runner') wins++
    if (s.winner === 'draw') draws++
    const points = s.winner === 'runner' ? 1 : s.winner === 'draw' ? 0.5 : 0
    for (const gate of s.initialExits) gatePoints[gate] = (gatePoints[gate] ?? 0) + points
  }
  const pct = (i: number) => +((i * 100) / n).toFixed(1)
  const avg = (i: number) => +(i / n).toFixed(2)
  const p90 = durations.findIndex((_, r) => durations.slice(0, r + 1).reduce((a, b) => a + b, 0) >= n * 0.9)
  return {
    map: map.name,
    id: map.id,
    plays,
    stories,
    events,
    incidents,
    sensors,
    scenario: map.mode,
    draft: !!args.draft,
    roster,
    pairs,
    techniques,
    wins,
    draws,
    strategy,
    n,
    seed,
    runner: pct(wins),
    draw: pct(draws),
    hunter: pct(n - wins - draws),
    ci95: ci(wins, n),
    completed,
    avg: avg(total),
    p90,
    early: pct(early),
    timeout: pct(timeouts),
    escape: pct(escaped / settings.runners),
    avgMoves: avg(actions),
    journeys: avg(journeys),
    orbital,
    activeRounds: avg(activeRounds / settings.runners),
    firstLoss: pct(firstLoss / settings.runners),
    firstEscape: pct(firstEscape / settings.runners),
    lossByTwo: pct((firstLoss + secondLoss) / settings.runners),
    escapeByTwo: pct((firstEscape + secondEscape) / settings.runners),
    finds: avg(finds),
    changes: avg(transfers),
    cards: avg(items),
    skills: avg(skills),
    probes: avg(probes),
    locks: avg(locks),
    stops: avg(stops),
    gates,
    gatePoints,
    deposits,
    redeemed,
    uses,
  }
}
