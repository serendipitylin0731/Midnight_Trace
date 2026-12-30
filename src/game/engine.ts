import { allowedTeam } from '../teamSizes'
import { restock } from './supplies'
import {
  startOperations,
  changeRound,
  condition,
  routeBonus,
  retireGate,
  needsStamp,
  needsMeeting,
} from './operations'
import { chance, award, assignSites } from './chance'
import { crossDevices, place } from './devices'
import { receive } from './effects'
import { cards } from './cards'
import { abilities, equipped, canCast, unavailable, unmet } from './abilities'
import { pairing, linkActive } from './links'
import { hasBond, type Roster } from './availability'
import { passive, diceTrait, dieSize } from './passives'
import { applyEffect, arrival, log } from './effects'
import { random, shuffled } from './random'
import {
  newIntel,
  tickIntel,
  scanCost,
  scanBlock,
  turnSweep,
  footprint,
  resolveSweep,
  reportText,
  type ScanOrder,
} from './intel'
import { deployment, type Positions } from './setup'
import { score, onBoard } from './score'
import { openPatrol } from './patrol'
import { legalRoutes, hasChange, matchMove, fareThrough } from './planner'
import { sameLine, isInterchange, network, lineName } from './rail'
export { isInterchange, sameLine } from './rail'
export { transferCost } from './planner'
import { roleIds, roles, teamName } from './roles'
import type { BoardMap, CardId, GameLog, GameState, Move, Player, Settings, Side } from './types'

function copyState(s: GameState): GameState {
  return {
    ...s,
    ops: { ...s.ops },
    mods: { ...s.mods },
    triggers: [...s.triggers],
    afters: [...s.afters],
    players: s.players.map((p) => ({ ...p, stats: { ...p.stats }, hand: [...p.hand] })),
    intel: { ...s.intel, ready: { ...s.intel.ready } },
    logs: [...s.logs],
    sightings: { ...s.sightings },
    claimed: { runner: [...s.claimed.runner], hunter: [...s.claimed.hunter] },
  }
}

function opposite(side: Side): Side {
  return side === 'hunter' ? 'runner' : 'hunter'
}

function isPublic(_s: GameState, p: Player) {
  return p.side === 'hunter'
}
function detected(s: GameState, p: Player) {
  return isPublic(s, p) || p.revealed
}
export function remember(s: GameState) {
  for (const p of s.players) {
    if (!onBoard(p)) delete s.sightings[p.id]
    else if (detected(s, p)) {
      s.sightings[p.id] = { station: p.station, line: p.line, round: s.round }
    }
  }
}

export function visiblePlayers(s: GameState, side: Side): Player[] {
  const out: Player[] = []
  for (const p of s.players) {
    if (!onBoard(p)) continue
    if (p.side === side) out.push(p)
    else if (detected(s, p))
      out.push({
        ...p,
        bondUnlocked: undefined,
        hand: [],
        ready: 0,
        visits: [],
        filter: undefined,
        prepaid: undefined,
        signal: 0,
        savedPass: 0,
        previous: null,
        ticket: false,
        rallied: false,
        stats: blankStats(),
        shield: false,
        bonus: 0,
        hidden: false,
        revealed: false,
      })
  }
  return out
}

export function visibleLogs(s: GameState, side: Side) {
  return s.logs.filter((entry) => entry.audience === 'both' || entry.audience === side)
}

export function visibleChances(s: GameState, side: Side) {
  return s.chances.filter((stop) => !s.claimed[side].includes(stop))
}

// Commit the sweep before revealing the count. Remaining points can pay
// for a route, including transfers, using any already active modifiers.
export function probe(state: GameState, order: ScanOrder): GameState {
  const area = footprint(state, order)
  if (!area || scanBlock(state, area.kind, area.center)) return state
  const s = copyState(state)
  const actor = s.players[s.turn]
  const report = resolveSweep(s, area)
  delete s.mods.radar
  s.points -= scanCost(s.map)
  log(s, 'system', actor.name + ' · ' + reportText(report, s.map), 'hunter', 'hunter')
  if (s.points > 0) return s
  actor.previous = {
    stops: 0,
    changed: false,
    played: !!s.usedCard,
    die: s.die,
    found: false,
    scanned: true,
    locked: report.count > 0,
  }
  return complete(s)
}

export function refreshChances(s: GameState, first: boolean) {
  // Moving a marker away from an occupied station would give away hidden positions.
  const pool = Object.keys(s.map.stations).filter(
    (n) =>
      !s.initialExits.includes(n) &&
      !s.exits.includes(n) &&
      !s.ops.checkpoints.includes(n) &&
      !s.meetings.includes(n),
  )
  const deck = shuffled(s, pool)
  const start = first ? s.map.chanceStarts.filter((n) => pool.includes(n)) : []
  const rich = deck.filter((n) => isInterchange(s.map, n)).slice(0, Math.round(s.settings.chances * 0.4))
  const mix = s.map.deployment ? [...rich, ...deck] : deck
  s.chances = [...new Set([...start, ...mix])].slice(0, s.settings.chances)
  assignSites(s)
  s.claimed = { runner: [], hunter: [] }
}

export const blankStats = () => ({
  stops: 0,
  changes: 0,
  cards: 0,
  finds: 0,
  probes: 0,
  locks: 0,
  catches: 0,
  skills: 0,
})

export function createGame(
  map: BoardMap,
  settings: Settings = map.settings,
  seed = Date.now(),
  selections?: Positions,
  roster?: Roster,
): GameState {
  const { runners, hunters, rounds, runnerDie, hunterDie, refresh, radius, chances, gates } = settings
  if (
    ![runners, hunters, rounds, runnerDie, hunterDie, refresh].every((n) => Number.isInteger(n) && n >= 1) ||
    ![radius, chances, gates].every((n) => Number.isInteger(n) && n >= 0) ||
    (settings.contacts !== undefined && ![0, 1, 2].includes(settings.contacts)) ||
    (settings.interval !== undefined && (!Number.isInteger(settings.interval) || settings.interval < 0)) ||
    runners > map.runnerStarts.length ||
    (map.deployment ? !allowedTeam(map, runners, hunters) : hunters > map.hunterStarts.length)
  ) {
    throw new RangeError('人数、骰面、回合或刷新参数与地图不匹配')
  }
  const board = deployment(map, settings, seed, selections)
  const players: Player[] = []
  for (const side of ['runner', 'hunter'] as const) {
    const escape = side === 'runner'
    const count = escape ? runners : hunters
    const lineup = escape ? settings.runnerRoles : settings.hunterRoles
    const defaults = roleIds(side)
    for (let i = 0; i < count; i++) {
      const station = (escape ? board.runners : board.hunters)[i]
      if (!network(map).lines.has(station) || players.some((p) => p.station === station)) {
        throw new RangeError('无效或重复的出生站 ' + station)
      }
      const label = teamName[side]
      const chosen = lineup?.[i]
      const role =
        chosen && roles[chosen]?.side === side && !players.some((p) => p.role === chosen)
          ? chosen
          : (defaults.find(
              (id) => !players.some((p) => p.role === id) && !lineup?.slice(i + 1, count).includes(id),
            ) ?? defaults[i % defaults.length])
      const openingCard = roles[role].openingCard
      players.push({
        id: side + (i + 1),
        name: count === 1 ? label : label + ' ' + String(i + 1).padStart(2, '0'),
        side,
        role,
        ticket: false,
        visits: [],
        ability: equipped(role, settings.abilities?.[side + (i + 1)]),
        ready: 2,
        partner: '',
        savedPass: 0,
        signal: 0,
        rallied: false,
        previous: null,
        station,
        line: null,
        hand: openingCard ? [openingCard] : [],
        captured: false,
        escaped: false,
        retiredAt: 0,
        stats: blankStats(),
        bonus: 0,
        hidden: false,
        revealed: false,
        shield: role === 'medic' || role === 'guard',
      })
    }
  }
  for (const side of ['runner', 'hunter'] as const) {
    const seats = players.filter((p) => p.side === side)
    if (seats.length < 2) continue
    for (const [i, p] of seats.entries()) {
      p.partner = seats[(i + 1) % seats.length].role
      p.bondUnlocked = hasBond(roster, p.role, p.partner)
    }
  }
  const s: GameState = {
    map,
    ops: { now: null, next: null, shift: null, checkpoints: [] },
    settings: { ...settings },
    seed: seed >>> 0,
    patrolSeed: (seed ^ 0x5d91e3f7) >>> 0,
    round: 1,
    turn: 0,
    players,
    phase: 'roll',
    die: 0,
    points: 0,
    usedCard: null,
    cast: false,
    mods: {},
    triggers: [],
    afters: [],
    lost: 0,
    meetings: board.meetings,
    gap: board.gap,
    intel: newIntel(map),
    exits: board.exits,
    initialExits: board.exits.slice(),
    chances: [],
    devices: [],
    sites: {},
    pending: null,
    claimed: { runner: [], hunter: [] },
    logs: [],
    sightings: {},
    winner: null,
    reason: '',
  }
  startOperations(s, board.checkpoints)
  refreshChances(s, true)
  remember(s)
  log(s, 'system', map.title + ' · 追逃开始，夜渡盟先行动')
  for (const p of players) log(s, 'system', p.name + ' 从' + p.station + '出发', p.side, p.side)
  // Both lineups are locked. Record each departure once, without exposing a live position.
  const departures = players.filter((p) => p.side === 'runner')
  for (const p of departures) {
    s.sightings[p.id] = { station: p.station, round: 1, line: null, origin: true }
  }
  log(
    s,
    'system',
    '出发站记录 · ' +
      departures.map((p) => roles[p.role].name + '从' + p.station + '出发').join('、') +
      '。只记录起点。',
    'hunter',
  )
  return s
}

export function roll(state: GameState): GameState {
  if (state.phase !== 'roll') return state
  const s = copyState(state)
  const p = s.players[s.turn]
  s.die = random(s, dieSize(s)) + 1
  s.phase = 'move'
  const trait = passive(s, p)
  const die = diceTrait(s, p)
  const bond = p.bondUnlocked === true && pairing(p.role, p.partner)
  s.mods = { pass: p.savedPass, radar: p.signal }
  p.signal = 0
  p.savedPass = 0
  const step = s.die + (die.points ?? 0)
  s.points = Math.max(1, Math.min(12, step + p.bonus))
  s.lost = Math.max(0, step - s.points)
  p.bonus = 0
  if (trait) {
    if (p.role === 'lamp') p.rallied = true
    applyEffect(s, p, trait)
  }
  if (
    trait ||
    Object.keys(die).length ||
    (s.round % 2 === 0 && ['radar', 'guide', 'dispatch'].includes(p.role))
  )
    s.triggers.push(roles[p.role].skill)
  if (bond && linkActive(bond, s.round)) {
    applyEffect(s, p, bond.effect)
    s.triggers.push(bond.name)
  }
  const weather = condition(s, p)
  if (weather) applyEffect(s, p, weather)
  restock(s, p)
  log(
    s,
    'roll',
    p.name + ' 掷出 ' + s.die + ' 点' + (s.points !== s.die ? '，可用 ' + s.points + ' 点' : ''),
    p.side,
    p.side,
  )
  return s
}

export function cardBlock(s: GameState, id: CardId) {
  const p = s.players[s.turn],
    c = cards[id]
  if (s.phase !== 'move') return '掷骰后可使用'
  if (!c || !p.hand.includes(id) || (c.side !== 'both' && c.side !== p.side)) return '未持有这张道具'
  const effect = c.effect
  if (effect.scanFilter && p.filter) return '已有待用的信号鉴别设备'
  if (effect.payment === 'discard' && p.hand.length < 2) return '需要另一张手牌'
  if (effect.chargeIntel && s.intel.energy >= 10) return '情报点已满'
  if (id === 'silence' && s.points < 2) return '需要至少 2 点行动点'
  const reason = unmet(s, c.when) || unavailable(s, effect)
  if (reason) return reason
  if (id === 'transfer' && !hasChange(s)) return '没有需要付费的换乘'
  if (id === 'reroll' && s.die >= dieSize(s)) return '骰面已达最大'
  if (id === 'shield' && p.shield) return '已有护盾'
  if (id === 'mirror' && s.die * 2 >= dieSize(s) + 1) return '翻面不能提高点数'
  if (id === 'bottom' && s.die >= Math.min(3, dieSize(s))) return '已经达到保底值'
  if (effect.charge && !effect.gift && p.ready <= s.round && (!effect.clean || !s.lost))
    return '没有可缩短的冷却或减速'
  if (id === 'collector' && !s.chances.some((n) => !s.claimed[p.side].includes(n))) return '本轮已无机会站'
  return ''
}
export function canUseCard(s: GameState, id: CardId): boolean {
  return !cardBlock(s, id)
}

export function castSkill(state: GameState): GameState {
  if (!canCast(state)) return state
  const s = copyState(state)
  const p = s.players[s.turn],
    a = abilities[p.ability]
  s.cast = true
  p.stats.skills++
  p.ready = s.round + a.cooldown
  s.triggers.push(a.name)
  log(s, 'skill', p.name + ' 发动' + a.name, p.side, p.side)
  applyEffect(s, p, a.effect)
  return s
}

// Free a slot before a resupply or before moving. Discarding never plays the effect.
export function discardCard(state: GameState, id: CardId): GameState {
  if (state.phase !== 'roll' && state.phase !== 'move') return state
  const index = state.players[state.turn].hand.indexOf(id)
  if (index < 0) return state
  const s = copyState(state)
  const actor = s.players[s.turn]
  actor.hand.splice(index, 1)
  log(s, 'system', actor.name + ' 丢弃了' + cards[id].name, actor.side, actor.side)
  return s
}

export function useCard(state: GameState, id: CardId): GameState {
  if (!canUseCard(state, id)) return state
  const s = copyState(state)
  const p = s.players[s.turn]
  p.hand.splice(p.hand.indexOf(id), 1)
  s.playedCards = [...(state.playedCards ?? (state.usedCard ? [state.usedCard] : [])), id]
  s.usedCard = id
  p.stats.cards++
  log(s, 'card', p.name + ' 使用了' + cards[id].name, p.side, p.side)
  const e = cards[id].effect
  if (e.device) place(s, p, e.device)
  applyEffect(s, p, e)
  return s
}

export function legalMoves(s: GameState, via?: string): Move[] {
  return legalRoutes(s, visiblePlayers(s, s.players[s.turn].side), via)
}

function finish(s: GameState) {
  const result = score(s)
  s.winner = result.winner
  s.reason =
    result.grade +
    ' · ' +
    result.escaped +
    '/' +
    result.total +
    ' 人撤离，' +
    result.caught +
    ' 人被捕' +
    (result.active ? '，' + result.active + ' 人滞留' : '')
  s.phase = 'end'
  log(s, 'system', s.reason, 'both', result.winner === 'draw' ? undefined : result.winner)
}
function nextTurn(s: GameState) {
  do {
    s.turn++
    if (s.turn === s.players.length) {
      s.turn = 0
      s.round++
      tickIntel(s)
      changeRound(s)
      s.devices = s.devices.filter((d) => d.through >= s.round)
      if (s.settings.chances > 0 && (s.round - 1) % s.settings.refresh === 0) {
        refreshChances(s, false)
        log(s, 'system', '机会站已刷新')
      }
    }
  } while (!onBoard(s.players[s.turn]))
  s.usedCard = null
  s.playedCards = undefined
  s.mods = {}
  s.triggers = []
  s.afters = []
  s.lost = 0
  s.cast = false
  s.points = 0
  s.die = 0
  s.phase = 'roll'
  openPatrol(s)
}

export function move(state: GameState, choice: Move): GameState {
  const route = legalMoves(state, choice.via).find((m) => matchMove(m, choice))
  if (!route) return state
  const s = copyState(state),
    p = s.players[s.turn]
  if (p.side === 'hunter') p.signal = Math.min(3, p.signal + (s.mods.radar ?? 0))
  const changes = p.stats.changes
  if (route.legs.length) delete p.prepaid
  else if (route.deposit) p.prepaid = (p.prepaid ?? 0) + route.deposit
  p.revealed = !!s.mods.expose
  p.hidden = !p.revealed && (!!s.mods.cloak || (p.role === 'scout' && s.round === 2 && !s.usedCard))
  let index = 0,
    hit = false
  const used: string[] = []
  // The client submits an itinerary. Only the referee observes a runner on
  // an intermediate stop. The rest of the itinerary is discarded on contact.
  for (const leg of route.legs) {
    if (p.line && p.line !== leg.line && !sameLine(p.line, leg.line)) p.stats.changes++
    p.line = leg.line
    used.push(lineName(leg.line, s.map))
    for (let j = 0; j < leg.steps; j++) {
      p.station = route.path[index++]
      const other = s.players.find((q) => q.side !== p.side && onBoard(q) && q.station === p.station)
      if (!other) continue
      if (p.side !== 'hunter') throw Error('巡轨署驻守站点不可穿越')
      other.captured = true
      other.retiredAt = s.round
      p.stats.catches++
      log(s, 'capture', p.name + ' 在' + p.station + '抓获' + other.name, 'both', p.side)
      hit = true
      break
    }
    if (hit) break
  }
  if (s.mods.double)
    s.intel.echoes = [...s.intel.echoes, { kind: 'double', station: p.station, through: s.round, path: [] }]
  if (p.side === 'hunter' && index) {
    // A capture cuts the planned path short. Share only the visited stations,
    // with no disclosure of whether the arrested player was cloaked.
    const prior = s.intel.checked
    s.intel.checked = {
      stops: [
        ...new Set([
          ...(prior?.stops ?? []),
          state.players[state.turn].station,
          ...route.path.slice(0, index),
        ]),
      ],
      arrests: hit ? [...(prior?.arrests ?? []), p.station] : (prior?.arrests ?? []),
    }
  }
  p.stats.stops += index
  const sweep = turnSweep(s)
  const from = state.players[s.turn].station
  p.previous = {
    from,
    reversed: from !== p.station && p.previous?.from === p.station,
    stops: index,
    changed: p.stats.changes > changes,
    played: !!s.usedCard,
    die: s.die,
    found: index > 0 && s.chances.includes(p.station) && !s.claimed[p.side].includes(p.station),
    scanned: !!sweep,
    locked: !!sweep?.count,
  }
  routeBonus(s, p, route, p.stats.changes - changes)
  arrival(s, p, fareThrough(state, route, index))
  if (s.devices.length) crossDevices(s, p, route.path.slice(0, index))
  if (index > 1 && s.afters.includes('collect')) {
    const at = route.path
      .slice(0, index - 1)
      .find((n) => s.chances.includes(n) && !s.claimed[p.side].includes(n))
    if (at) {
      s.claimed[p.side].push(at)
      p.stats.finds++
      receive(s, p, { draw: 1 })
      log(s, 'chance', p.name + ' 从' + at + '随车取货', p.side, p.side)
    }
  }
  if (index) {
    log(s, 'move', p.name + ' 乘' + used.join(' → ') + ' 到达' + p.station, p.side, p.side)
    if (p.previous.found) chance(s, p)
  } else if (used.length) {
    log(
      s,
      'move',
      p.name + ' 在' + p.station + '换乘' + used[0] + '，消耗 ' + route.cost + ' 点',
      p.side,
      p.side,
    )
  } else
    log(
      s,
      'move',
      p.name + ' 留在' + p.station + (route.deposit ? '，累计预付本站换乘 ' + p.prepaid + ' 点' : ''),
      p.side,
      p.side,
    )
  if (s.phase === 'choice') return s
  return complete(s)
}

export function decide(state: GameState, index: number) {
  const story = state.pending
  if (state.phase !== 'choice' || !story || !Number.isInteger(index) || !story.options[index]) return state
  const s = copyState(state),
    p = s.players[s.turn],
    option = story.options[index]
  s.pending = null
  log(s, 'chance', p.name + ' · ' + story.name + ' · ' + option.label, p.side, p.side)
  award(s, p, option.effect, story.name)
  return complete(s)
}

function complete(s: GameState) {
  const p = s.players[s.turn]
  if (p.side === 'runner' && s.exits.includes(p.station) && !needsStamp(s, p) && !needsMeeting(s, p)) {
    p.escaped = true
    p.retiredAt = s.round
    retireGate(s, p.station)
    log(s, 'escape', p.name + ' 从' + p.station + '撤离 · 出口已关闭', 'both', 'runner')
  } else if (detected(s, p)) log(s, 'move', p.name + ' 位于' + p.station, opposite(p.side), p.side)
  remember(s)
  if (
    !s.players.some((q) => q.side === 'runner' && onBoard(q)) ||
    (s.round >= s.settings.rounds && s.turn === s.players.length - 1)
  )
    finish(s)
  else nextTurn(s)
  return s
}
