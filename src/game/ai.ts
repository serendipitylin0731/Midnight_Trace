import { intelView, type ScanOrder } from './intel'
import { cards } from './cards'
import { localSignals } from './sight'
import { visibleDevices } from './devices'
import type { Reward } from './stories'
import { roles } from './roles'
import { onBoard } from './score'
import {
  roll,
  probe,
  castSkill,
  move,
  decide,
  blankStats,
  isInterchange,
  useCard,
  visibleChances,
  visiblePlayers,
} from './engine'
import type { BoardMap, CardId, GameState, Move } from './types'
import { think } from './strategy/tactics'
import { rememberTurn, type Memories, type Observation, type SeatMemory } from './strategy/memory'
import { forgetTimetable } from './strategy/railCost'

function planEvent(state: GameState) {
  const p = state.players[state.turn]
  if (!state.pending) throw Error('没有待处理的事件')
  const decision = (r: Reward): number => {
    if (r.risk)
      return (
        0.5 * (decision(r.risk[0]) + decision(r.risk[1])) + (roles[p.role].style === 'supply' ? 0.25 : -0.17)
      )
    const value =
      (r.bonus ?? 0) +
      (r.cover ? (p.side === 'runner' ? 1.4 : 0.75) : 0) -
      (r.alert ? 1 : 0) +
      (r.delay ?? 0) * 0.7 +
      (r.shield && !p.shield ? 0.45 : 0) +
      (r.savePass ?? 0) * 0.76 +
      (r.draw ?? 0) * 0.94 +
      Math.min(r.charge ?? 0, Math.max(0, p.ready - state.round - 1)) * 0.67 -
      (r.lock ?? 0) * 0.52 +
      (r.clean && p.bonus < 0 ? 0.85 : 0)
    const card = r.card
      ? 1.05 + (cards[r.card].effect.points ?? 0) * 0.44 + (cards[r.card].effect.cloak ? 0.43 : 0)
      : 0
    const give =
      (r.gift ? decision(r.gift) : 0) +
      (r.team
        ? decision(r.team) * Math.min(3, state.players.filter((q) => q.side === p.side && onBoard(q)).length)
        : 0)
    return (
      value +
      card +
      give * (roles[p.role].style === 'support' ? 0.95 : 0.62) -
      (r.discard && p.hand.length ? 0.46 : 0)
    )
  }
  const values = state.pending.options.map((o) => decision(o.effect))
  return values.indexOf(Math.max(...values))
}

export interface Agent {
  chooseScan(state: GameState): ScanOrder | null
  chooseEvent(state: GameState): number
  chooseSkill(state: GameState): boolean
  chooseMove(state: GameState): Move
  chooseCard(state: GameState): CardId | null
  remember?(state: GameState, actual: string, step?: Move): Observation
}

type Preference = (m: Move, chances: string[]) => number
const interchanges = new WeakMap<BoardMap, Set<string>>()

// Each seat owns its tie-breaker. Bonuses are small compared with a one-stop
// detour. Nobody supplies destinations or plays cards for a teammate.
function preference(map: BoardMap, role: string): Preference {
  let hubs = interchanges.get(map)
  if (!hubs) {
    hubs = new Set<string>()
    for (const stop of Object.keys(map.stations)) if (isInterchange(map, stop)) hubs.add(stop)
    interchanges.set(map, hubs)
  }
  switch (role) {
    case 'guide':
    case 'dispatch':
      return (m) => (hubs.has(m.to) ? 0.08 : 0)
    case 'lucky':
    case 'medic':
      return (m, chances) => (m.path.length && chances.includes(m.to) ? 0.08 : 0)
    case 'scout':
      return (m) => (hubs.has(m.to) ? 0 : 0.06)
    case 'guard': {
      const termini = map.exits
      return (m) => (termini.includes(m.to) ? 0.08 : 0)
    }
    case 'radar':
      return (m) => (hubs.has(m.to) ? 0.06 : 0)
    case 'ace':
      return (m) => (m.transfer === 0 ? 0.04 : 0)
    default: {
      const style = roles[role].style
      if (style === 'routes') return (m) => (hubs.has(m.to) ? 0.12 : 0.01)
      if (style === 'supply') return (m, c) => (c.includes(m.to) ? 0.18 : 0)
      if (style === 'support') return (m, c) => (c.includes(m.to) ? 0.08 : m.transfer === 0 ? 0.03 : 0)
      if (style === 'intel') return (m) => (hubs.has(m.to) ? 0.05 : 0)
      return (m) => 0.01 * Math.min(m.path.length, 5)
    }
  }
}

// Project the engine state before giving it to a decision function. Unknown
// seats remain in turn order, but have no coordinate. The real engine always
// resolves the returned action on the authoritative, unmasked state.
export function observe(game: GameState, id: string): GameState {
  const actor = game.players[game.turn]
  if (actor.id !== id || !onBoard(actor)) throw new Error('智能体只能在自己的行动时决策')
  const visible = visiblePlayers(game, actor.side)
  const sightings: GameState['sightings'] = {}
  const players = game.players.map((p) => {
    if (p.id === id) return { ...actor, hand: [...actor.hand] }
    const seen = visible.find((v) => v.id === p.id)
    if (p.side !== actor.side && game.sightings[p.id]) sightings[p.id] = game.sightings[p.id]
    return {
      id: p.id,
      name: p.name,
      role: p.role,
      ability: p.ability,
      partner: p.partner,
      ready: 0,
      previous: null,
      ticket: false,
      visits: [],
      savedPass: 0,
      signal: 0,
      rallied: false,
      side: p.side,
      captured: p.captured,
      escaped: p.escaped,
      retiredAt: p.retiredAt,
      stats: blankStats(),
      station: seen?.station ?? '',
      line: seen?.line ?? null,
      hand: [],
      hidden: false,
      shield: false,
      bonus: 0,
      revealed: !!seen,
    }
  })
  return {
    map: game.map,
    settings: game.settings,
    players,
    round: game.round,
    turn: game.turn,
    phase: game.phase,
    pending: game.pending,
    ops: game.ops,
    sites: game.sites,
    points: game.points,
    die: game.die,
    usedCard: game.usedCard,
    playedCards: game.playedCards?.slice(),
    mods: game.mods,
    cast: game.cast,
    triggers: game.triggers,
    afters: game.afters,
    lost: game.lost,
    meetings: game.meetings,
    gap: game.gap,
    intel: { ...intelView(game, actor.side), local: localSignals(game, actor) },
    sightings,
    exits: game.exits,
    initialExits: game.initialExits,
    devices: visibleDevices(game, actor.side, actor),
    chances: visibleChances(game, actor.side),
    claimed: { runner: [], hunter: [] },
    seed: 0,
    logs: [],
    winner: game.winner,
    reason: '',
  }
}

function createAgent(map: BoardMap, id: string, role: string, memory: SeatMemory = {}): Agent {
  const prefer = preference(map, role)
  const advice = new WeakMap<GameState, ReturnType<typeof think>>()
  function plan(game: GameState) {
    const previous = advice.get(game)
    if (previous) return previous
    const choice = think(observe(game, id), prefer, memory)
    advice.set(game, choice)
    return choice
  }
  return {
    remember(game, actual, step) {
      const seen = plan(game).observation
      rememberTurn(memory, game, actual, seen, step)
      return seen
    },
    chooseScan: (game) => plan(game).scan,
    chooseEvent: (game) => planEvent(observe(game, id)),
    chooseSkill: (game) => plan(game).skill,
    chooseCard: (game) => plan(game).card,
    chooseMove: (game) => plan(game).move,
  }
}

export function createAgents(game: GameState, memories: Memories = {}): Record<string, Agent> {
  return Object.fromEntries(
    game.players.map((p) => [p.id, createAgent(game.map, p.id, p.role, (memories[p.id] ??= {}))]),
  )
}

// Convenience entry points for a single active seat.
export function chooseCard(state: GameState) {
  const p = state.players[state.turn]
  return createAgent(state.map, p.id, p.role).chooseCard(state)
}

export function chooseMove(state: GameState) {
  const p = state.players[state.turn]
  return createAgent(state.map, p.id, p.role).chooseMove(state)
}

// Offline play only. API matches use a separate referee, with no bot fallback.
export function takeTurn(state: GameState, agent: Agent) {
  let s = roll(state)
  // A draw or a scan changes what can be done next. Re-evaluate the full
  // decision after each effect. Bound only automated draw chains.
  for (let i = 0; i < 9; i++) {
    if (!s.cast && agent.chooseSkill(s)) {
      const next = castSkill(s)
      if (next !== s) {
        s = next
        continue
      }
    }
    const card = agent.chooseCard(s)
    if (card) {
      const next = useCard(s, card)
      if (next !== s) {
        s = next
        continue
      }
    }
    const order = agent.chooseScan(s)
    if (!order) break
    const next = probe(s, order)
    if (next === s) break
    if (next.phase !== 'move') {
      agent.remember?.(s, s.players[s.turn].station)
      return { next, step: undefined }
    }
    s = next
  }
  const step = agent.chooseMove(s)
  let next = move(s, step)
  if (next.phase === 'choice') next = decide(next, agent.chooseEvent(next))
  if (next === s) throw Error('自动决策提交的行程无效 ' + s.players[s.turn].id)
  const intent = agent.remember?.(s, next.players[s.turn].station, step).intent
  return { next, step, intent }
}

export function clearRouteCache(map: BoardMap) {
  forgetTimetable(map)
  interchanges.delete(map)
}
