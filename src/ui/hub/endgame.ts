import { cityBoard } from '../../maps/catalog'
import type { BoardMap, CardId, GameState, Settings, Side } from '../../game/types'
import { network, distance, distances, changeFare, rideFare, isInterchange } from '../../game/rail'
import { startOperations, type IncidentId } from '../../game/operations'
import { daySeed, shuffled } from '../../game/random'
import { refreshChances, remember } from '../../game/engine'
import { log } from '../../game/effects'
import { openPatrol } from '../../game/patrol'
import { roleIds } from '../../game/roles'
import { permittedSkill, type Roster } from '../../game/availability'
import { type Brief, type Scene } from './missions'
import { fresh, type Session } from '../session'
import { canDeploy, type Stage } from './campaign'

export const conditions: Record<Scene, { title: string; event: IncidentId; hand: CardId[]; note: string }> = {
  sprint: {
    title: '末班冲刺',
    event: 'first',
    hand: ['boost', 'cloak', 'transfer'],
    note: '联络已完成，可直接前往出口。',
  },
  pursuit: {
    title: '沿线追踪',
    event: 'nonstop',
    hand: ['pounce', 'boost', 'thermal'],
    note: '有一条上轮目击记录。沿途抓捕不必停站。',
  },
  handoff: {
    title: '中途接应',
    event: 'moving',
    hand: ['transfer', 'boost', 'shelter'],
    note: '还差一次联络，必须在蓝色站点停下。',
  },
  ambush: {
    title: '抢先布防',
    event: 'tandem',
    hand: ['snare', 'boost', 'flash'],
    note: '巡轨署已靠近逃生通道，可提前布置装置。',
  },
  trace: {
    title: '真假信号',
    event: 'net',
    hand: ['audit', 'thermal', 'transfer'],
    note: '圈内可能存在假人。用静态视野交叉确认。',
  },
  relay: {
    title: '过闸补票',
    event: 'tailwind',
    hand: ['reroll', 'boost', 'ghost'],
    note: '已完成联络，途经验票站后才能撤离。',
  },
  switch: {
    title: '临时折返',
    event: 'moving',
    hand: ['transfer', 'switchback', 'boost'],
    note: '还差一次联络，注意当前所在的线路。',
  },
  duel: {
    title: '最后一人',
    event: 'rhythm',
    hand: ['boost', 'reroll', 'shield'],
    note: '只剩一名夜渡盟特员还在场上。',
  },
  convoy: {
    title: '多线突围',
    event: 'festival',
    hand: ['boost', 'handoff', 'transfer'],
    note: '每人还差一次联络。出口用后关闭，队友要分路。',
  },
  blackout: {
    title: '暴露危机',
    event: 'fog',
    hand: ['cloak', 'erase', 'boost'],
    note: '你已被定位，可以利用隐身或速度拉开距离。',
  },
  siege: {
    title: '联合封锁',
    event: 'gift',
    hand: ['trace', 'snare', 'turbo'],
    note: '多支队伍已分头行动。注意不同方向的撤离口。',
  },
  rescue: {
    title: '分批撤离',
    event: 'power',
    hand: ['relay', 'boost', 'transfer'],
    note: '已有一人撤离。带上剩余的文件，亲自抵达出口。',
  },
}

interface Approach {
  route: string[]
  line: string
  cost: number
}
// Walk backwards from each authored terminal. Prefer a playable rail corridor
// over straight-line distance; a two-stop airport hop and a long transfer have
// different costs. Every route is a simple path, including its interchange legs.
function corridor(map: BoardMap, gate: string, want: number, avoid: Set<string>, preferChange: boolean) {
  const rail = network(map)
  const depth = distances(map, gate)
  const paths = new Map<string, Approach>([[gate, { route: [gate], line: '', cost: 0 }]])
  let best: Approach | undefined,
    lowest = Infinity
  for (const [at, d] of depth) {
    if (d > Math.min(want + 3, 16)) break
    const current = paths.get(at)
    if (!current) continue
    if (d >= 3 && !avoid.has(at)) {
      const penalty =
        Math.abs(current.cost - want) * 2 +
        Math.abs(d - want) * 0.12 +
        (preferChange && current.cost === d ? 1 : 0)
      if (penalty < lowest) {
        best = current
        lowest = penalty
      }
    }
    for (const n of rail.adjacent.get(at)!) {
      if (depth.get(n) !== d + 1 || avoid.has(n)) continue
      for (const line of rail.lines.get(n)!) {
        const idx = rail.indices.get(line)!,
          delta = Math.abs(idx.get(at)! - idx.get(n)!)
        if (delta !== 1 && !(line.loop && delta === idx.size - 1)) continue
        const cost =
          current.cost +
          rideFare(line.service, 1) +
          (current.line ? changeFare(map, at, line.id, current.line, map.settings.transfer) : 0)
        if ((paths.get(n)?.cost ?? Infinity) <= cost) continue
        paths.set(n, { route: [...current.route, n], cost, line: line.id })
      }
    }
  }
  return best
}
function take<T>(list: T[], description: string) {
  if (!list.length) throw Error('不完整的残局 · ' + description)
  return list[0]
}
const pending = (scene: Scene) => ['convoy', 'switch', 'handoff'].includes(scene)
const cache = new WeakMap<Brief, ReturnType<typeof arrange>>()
export function layout(stage: Brief) {
  const existing = cache.get(stage)
  if (existing) return existing
  const value = arrange(stage)
  cache.set(stage, value)
  return value
}
function arrange(t: Brief) {
  const map = cityBoard(t.city),
    { runners, hunters, gates } = map.settings
  if (!map.exits.includes(t.gate)) throw Error(t.title + ' · 无效撤离点 ' + t.gate)
  const stream = { seed: daySeed(t.title + t.gate) }
  const stations = shuffled(stream, Object.keys(map.stations))
  const pool = [
    t.gate,
    ...shuffled(
      stream,
      map.exits.filter((e) => e !== t.gate),
    ),
  ]
  const routes: Approach[] = [],
    reserved = new Set<string>(),
    used = new Set<string>()
  const budget = Math.round(t.rounds * (map.settings.runnerDie + 1) * 0.5)
  for (const gate of pool) {
    if (routes.length >= runners) break
    if (reserved.has(gate)) continue
    const desired =
      routes.length === 0
        ? t.side === 'hunter'
          ? Math.max(6, Math.min(11, budget - 2))
          : Math.min(t.scene === 'sprint' ? 5 : 14, Math.max(5, budget - 3))
        : Math.max(5, Math.min(14, budget - 3 + routes.length))
    const path = corridor(map, gate, desired, reserved, t.scene === 'switch')
    if (!path) continue
    routes.push(path)
    for (const station of path.route) reserved.add(station)
    used.add(path.route.at(-1)!)
  }
  if (routes.length !== runners || routes[0].route[0] !== t.gate) throw Error(t.title + ' · 无有效接应路线')
  const activeGates = routes.map((r) => r.route[0])
  const exits = [...new Set([...activeGates, ...pool.filter((n) => !reserved.has(n)), ...pool])].slice(
    0,
    gates,
  )
  const origins = routes.map((r) => r.route.at(-1)!)
  const targets = routes.map((r) => r.route[Math.max(1, r.route.length - 3)])
  const gap = map.settings.contacts === 2 ? 5 : 1
  const meetings: string[] = []
  if (pending(t.scene)) meetings.push(...targets)
  const wait = stations
    .filter((n) => !reserved.has(n) && !exits.includes(n))
    .sort((a, b) => Number(isInterchange(map, b)) - Number(isInterchange(map, a)))
  for (const n of wait) {
    if (meetings.length >= Math.max(5, runners * 3)) break
    if (meetings.every((k) => distance(map, k, n) >= gap)) meetings.push(n)
  }
  const visits = origins.map((n, i) => {
    const need = (map.settings.contacts ?? 1) - Number(pending(t.scene))
    const available = meetings.filter((k) => !targets.includes(k))
    available.sort((a, b) => distance(map, n, a) - distance(map, n, b))
    return available.slice(0, need)
  })
  const chasers: string[] = []
  const dist = (a: string, b: string) => distance(map, a, b)
  const chase = t.side === 'hunter'
  for (let i = 0; i < hunters; i++) {
    const j = i % runners
    const focus = origins[j],
      approach = routes[j].route
    const distanceWanted =
      chase && i === 0
        ? t.scene === 'ambush'
          ? 3
          : 2
        : chase
          ? 4
          : i === 0 && t.scene === 'blackout'
            ? 3
            : i < runners
              ? 4
              : 6
    const forward = chase && ((i === 0 && t.scene !== 'trace') || t.scene === 'siege')
    const options = stations.filter((n) => !used.has(n) && !exits.includes(n) && n !== targets[j])
    const penalty = (n: string) =>
      Math.abs(dist(focus, n) - distanceWanted) * 3 +
      (forward ? (approach.includes(n) ? 0 : 3) : reserved.has(n) ? 16 : 0) +
      (chasers.some((m) => dist(m, n) < 3) ? 5 : 0) +
      (isInterchange(map, n) ? 0 : 0.3)
    const sorted = options.map((n) => ({ n, v: penalty(n) })).sort((a, b) => a.v - b.v)
    const selected = take(sorted, t.title).n
    chasers.push(selected)
    used.add(selected)
  }
  const clue = take(
    [...network(map).adjacent.get(origins[0])!].sort((a, b) => dist(t.gate, b) - dist(t.gate, a)),
    t.title,
  )
  const retired = origins.map((_, i) =>
    t.scene === 'duel' && i > 0
      ? i === 1 && runners === 3
        ? 'escaped'
        : 'captured'
      : t.scene === 'rescue' && i === runners - 1
        ? 'escaped'
        : undefined,
  )
  return { routes, origins, chasers, clue, visits, gap, meetings, exits, targets, retired }
}
function deployment(t: Stage, who: string, roster: Roster, skill?: string): Settings {
  const map = cityBoard(t.city)
  if (!canDeploy(t, who, roster)) throw Error('必须拥有符合本关阵营和组织要求的特员')
  const stream = { seed: daySeed(t.title) }
  const order = (side: Side) => {
    const all = shuffled(stream, roleIds(side))
    return side === t.side
      ? [
          who,
          ...all.filter((id) => id !== who && !t.options.includes(id)),
          ...t.options.filter((id) => id !== who),
        ]
      : all
  }
  return {
    ...map.settings,
    runnerRoles: order('runner'),
    hunterRoles: order('hunter'),
    abilities: { [t.side + '1']: permittedSkill(roster, who, skill) },
  }
}
function seat(t: Stage, s: GameState) {
  const a = layout(t)
  s.round = s.settings.rounds - t.rounds + 1
  s.turn = t.side === 'runner' ? 0 : s.settings.runners
  s.meetings = a.meetings.slice()
  s.gap = a.gap
  s.logs = []
  s.sightings = {}
  s.exits = a.exits.slice()
  s.intel.energy = t.scene === 'trace' ? 8 : t.scene === 'siege' ? 7 : 5
  s.intel.next = s.round
  s.players.forEach((p, i) => {
    const runner = p.side === 'runner'
    const retired = a.retired[i]
    const path = a.routes[i]
    p.station = runner ? a.origins[i] : a.chasers[i - s.settings.runners]
    p.line = runner ? path.line : network(s.map).lines.get(p.station)![0].id
    p.ready = s.round
    if (runner) {
      p.visits = a.visits[i].slice()
      p.ticket = s.map.mode === 'relay' && t.scene !== 'relay'
      if (retired) {
        p.escaped = retired === 'escaped'
        p.captured = !p.escaped
        p.retiredAt = s.round - 1
        if (p.escaped) {
          p.station = path.route[0]
          s.exits = s.exits.filter((n) => n !== p.station)
        }
        p.line = null
      }
    }
    if (i === s.turn) p.hand = conditions[t.scene].hand.slice()
  })
  s.initialExits = s.exits.slice()
  startOperations(s)
  if (s.map.mode === 'relay' && t.scene === 'relay')
    s.ops.checkpoints = [...new Set([...a.targets, ...s.ops.checkpoints])]
  s.ops.now = { id: conditions[t.scene].event, round: s.round }
  if (s.ops.shift) {
    // Give the initial corridor a fair warning before the first service change.
    const closing = s.exits
      .filter((e) => !a.routes.some((r) => r.route[0] === e))
      .slice(0, s.ops.shift.opening.length)
    s.ops.shift = { ...s.ops.shift, closing, opening: s.ops.shift.opening.slice(0, closing.length) }
  }
  if (t.scene === 'trace') {
    s.intel.echoes = [{ kind: 'decoy', station: a.clue, path: [], through: s.round + 1 }]
  }
  if (t.scene === 'blackout') s.players[0].revealed = true
  if (t.side === 'hunter') s.sightings.runner1 = { round: s.round - 1, station: a.clue, line: null }
  remember(s)
  openPatrol(s)
  refreshChances(s, false)
  log(s, 'system', t.id + ' · ' + t.title + '　剩余 ' + t.rounds + ' 轮')
  log(s, 'system', conditions[t.scene].note, t.side)
  if (t.side === 'hunter') log(s, 'system', '上一轮目击 · ' + a.clue, 'hunter')
}
export function startStage(t: Stage, id: string, roster: Roster, seed: number, skill?: string): Session {
  const match = fresh(
    cityBoard(t.city),
    deployment(t, id, roster, skill),
    [t.side + '1'],
    seed,
    undefined,
    roster,
  )
  seat(t, match.s)
  match.stage = t.id
  const origins = match.s.players.map((p) => p.station)
  match.history = {
    origins,
    steps: [],
    retired: match.s.players.flatMap((p, i) => (p.escaped || p.captured ? [i] : [])),
  }
  return match
}
