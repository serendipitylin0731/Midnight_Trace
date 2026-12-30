import { random, shuffled } from './random'
import { distance, isInterchange, lineName } from './rail'
import { nearAlly } from './passives'
import { following, log, receive } from './effects'
import { onBoard } from './score'
import type { GameState, Move, Player, Effect } from './types'

// The forecast is public one cycle in advance. Weather and diversions never
// inspect hidden positions, inventory, individual claims or search results.
export const incidents = {
  bypass: ['临时快车', '指定线路连续乘坐一段时总费用减 1，最低 1 点。'],
  work: ['慢行施工', '指定线路每段乘车多花 1 点。'],
  moving: ['换乘步道', '全部换乘费用降低 1 点，可降至免费。'],
  gates: ['检修绕行', '普通换乘基础费用增加 1 点。'],
  first: ['清晨班车', '所有人掷出的 1 点提升为 2 点。'],
  peak: ['早高峰', '从换乘站出发，行动点 −1。'],
  fog: ['海雾', '本轮基础扫描档位 −1，最低为 1。'],
  net: ['联网排查', '扫描增幅 +1，夜渡盟本轮每次换乘减 1 点。'],
  gift: ['失物归还', '每人掷骰时抽取一张道具。满手牌转为下次行动点 +1。'],
  power: ['电力回升', '每人主动技能提前 1 轮就绪。'],
  wash: ['保洁专列', '撤除所有装置。掷骰时清除减速。'],
  coin: ['零钱优惠', '掷出 1 或 2 点，本次首次付费换乘免费。'],
  nonstop: ['绿灯波段', '本次不换线走满 3 站，下次行动点 +1。'],
  snack: ['站厅夜市', '移动到换乘站，下次行动点 +1。'],
  tailwind: ['顺风路段', '从普通站出发且掷出 1 或 2 点，行动点 +1。'],
  tandem: ['同路时刻', '出发时 2 站内有在场队友，首次付费换乘免费。'],
  festival: ['城市庆典', '本轮领取机会站奖励，下次行动点 +1。'],
  shuttle: ['加开接驳', '步行和接驳每站 1 点，从普通站发车还可少付 1 点换乘费。'],
  banner: ['安全演练', '所有人在掷骰时补充护盾。'],
  rhythm: ['全速巡游', '本轮普通地铁与电车连续乘坐时每第 3 站免费。'],
} as const
export type IncidentId = keyof typeof incidents
export type Notice = { id: IncidentId; round: number; line?: string }
export interface Shift {
  round: number
  closing: string[]
  opening: string[]
}
export interface Operations {
  now: Notice | null
  next: Notice | null
  shift: Shift | null
  checkpoints: string[]
}
export function bulletin(s: GameState, n: Notice) {
  const [name, desc] = incidents[n.id]
  const line = n.line ? lineName(n.line, s.map) : ''
  return { name, desc: line ? desc.replace('指定线路', line) : desc, line }
}
function forecast(s: GameState, round: number, prev?: IncidentId): Notice | null {
  if (!s.settings.interval || round > s.settings.rounds) return null
  const ids = (Object.keys(incidents) as IncidentId[]).filter((id) => id !== prev)
  const id = ids[random(s, ids.length)]
  if (id !== 'work' && id !== 'bypass') return { id, round }
  const available = s.map.lines.filter(
    (l) => l.stops.length >= 6 && l.stops.some((n) => distance(s.map, s.map.runnerStarts[0], n) <= 8),
  )
  const line = available[random(s, available.length)] ?? s.map.lines[0]
  return { id, round, line: line.id }
}
function scheduleShift(s: GameState, round: number): Shift | null {
  if (s.map.mode !== 'night' || round > s.settings.rounds) return null
  const used = s.players.filter((p) => p.escaped).map((p) => p.station)
  const spare = s.map.exits.filter((n) => !s.exits.includes(n) && !used.includes(n))
  const count = Math.min(2, spare.length, s.exits.length)
  if (!count) return null
  return { round, closing: shuffled(s, s.exits).slice(0, count), opening: shuffled(s, spare).slice(0, count) }
}
// Ticket stations are public before either team chooses a position. Use an
// independent stream, so neither the lineup nor the order of picks can reroll them.
export function drawCheckpoints(s: Pick<GameState, 'map' | 'seed' | 'settings' | 'exits' | 'meetings'>) {
  const { map } = s
  if (map.mode !== 'relay') return []
  const stream = { seed: (s.seed ^ 0xcf8d31a5) >>> 0 }
  const stations = Object.keys(map.stations).filter((n) => {
    const gap = distance(map, map.runnerStarts[0], n)
    return (
      gap >= 3 &&
      gap <= 7 &&
      !map.runnerStarts.includes(n) &&
      !map.hunterStarts.includes(n) &&
      !s.exits.includes(n) &&
      !s.meetings.includes(n) &&
      !map.exits.includes(n)
    )
  })
  const picked: string[] = []
  const pool = shuffled(stream, stations).sort(
    (a, b) => Number(isInterchange(map, b)) - Number(isInterchange(map, a)),
  )
  // Include at least one accessible check-in for every possible starting area.
  for (const origin of shuffled(stream, map.runnerStarts)) {
    const order = (n: string) => distance(map, n, origin) + Number(!isInterchange(map, n)) * 0.8
    if (picked.some((n) => distance(map, n, origin) <= 3)) continue
    const near = pool
      .filter((n) => picked.every((p) => distance(map, p, n) >= 2))
      .sort((a, b) => order(a) - order(b))[0]
    if (near) picked.push(near)
  }
  for (const gap of [3, 2, 1])
    for (const n of pool) {
      if (picked.length >= Math.min(15, Math.max(10, s.settings.gates))) return picked
      if (picked.every((p) => distance(map, n, p) >= gap)) picked.push(n)
    }
  return picked
}
export function startOperations(s: GameState, checkpoints = drawCheckpoints(s)) {
  s.ops.checkpoints = checkpoints
  s.ops.shift = scheduleShift(s, s.round === 1 ? 4 : s.round + 2)
  s.ops.next = forecast(s, s.round + 1)
}
export function changeRound(s: GameState) {
  const { shift, next } = s.ops
  s.ops.now = null
  if (next?.round === s.round) {
    s.ops.now = next
    s.ops.next = forecast(s, s.round + (s.settings.interval ?? 2), next.id)
    const now = bulletin(s, next)
    log(s, 'incident', now.name + ' · ' + now.desc)
    if (next.id === 'wash') s.devices = []
  }
  if (shift?.round === s.round) {
    const open = s.exits.map((name) => {
      const index = shift.closing.indexOf(name)
      return index < 0 ? name : shift.opening[index]
    })
    const newGates = open.filter((n) => !s.exits.includes(n))
    const closed = s.exits.filter((n) => !open.includes(n))
    s.exits = open
    s.chances = s.chances.filter((n) => !open.includes(n))
    s.sites = Object.fromEntries(s.chances.map((n) => [n, s.sites[n]]))
    if (newGates.length) log(s, 'incident', closed.join('、') + '关闭 · 新开' + newGates.join('、'))
    s.ops.shift = scheduleShift(s, s.round + 3)
  }
}
export function retireGate(s: GameState, name: string) {
  s.exits = s.exits.filter((n) => n !== name)
  const shift = s.ops.shift
  const seen = shift?.closing.indexOf(name) ?? -1
  if (shift && seen >= 0) {
    s.ops.shift = {
      ...shift,
      closing: shift.closing.filter((_, i) => i !== seen),
      opening: shift.opening.filter((_, i) => i !== seen),
    }
  }
}
export function condition(s: GameState, p: Player): Effect | undefined {
  const id = s.ops.now?.id
  if (!id) return
  const hub = isInterchange(s.map, p.station)
  switch (id) {
    case 'moving':
      return { discount: 1 }
    case 'first':
      if (s.die === 1) return { dice: 'two' }
      break
    case 'peak':
      if (hub) return { points: -1 }
      break
    case 'net':
      return p.side === 'runner' ? { discount: 1 } : { radar: 1 }
    case 'gift':
      return { draw: 1 }
    case 'power':
      return { charge: 1 }
    case 'wash':
      return { clean: true }
    case 'coin':
      if (s.die <= 2) return { pass: 1 }
      break
    case 'nonstop':
      return { after: 'straight' }
    case 'snack':
      return { after: 'junction' }
    case 'tailwind':
      if (!hub && s.die <= 2) return { points: 1 }
      break
    case 'tandem':
      if (nearAlly(s, p)) return { pass: 1 }
      break
    case 'festival':
      return { after: 'loot' }
    case 'shuttle':
      return { connector: true, discount: Number(!hub) }
    case 'banner':
      return { shield: true }
    case 'rhythm':
      return { stride: 3 }
  }
}
export function needsStamp(s: GameState, p: Player) {
  return s.map.mode === 'relay' && p.side === 'runner' && !p.ticket
}
export function meetingGoal(s: Pick<GameState, 'settings' | 'meetings'>) {
  return s.meetings.length ? (s.settings.contacts ?? 1) : 0
}
export function meetingRule(s: Pick<GameState, 'settings' | 'meetings' | 'gap'>) {
  const n = meetingGoal(s)
  return n === 0
    ? '本局无需联络。'
    : n === 1
      ? '每名夜渡盟特员须停靠任意一处蓝色联络站。'
      : '每名夜渡盟特员须停靠两处蓝色联络站，两站相隔至少 ' + s.gap + ' 站。'
}
export function needsMeeting(s: GameState, p: Player) {
  return p.side === 'runner' && p.visits.length < meetingGoal(s)
}
export function availableMeetings(s: GameState, p: Player) {
  if (!needsMeeting(s, p)) return []
  return p.visits.length ? s.meetings.filter((n) => distance(s.map, p.visits[0], n) >= s.gap) : s.meetings
}
export function objectives(s: GameState, p: Player) {
  return needsStamp(s, p) ? s.ops.checkpoints : needsMeeting(s, p) ? availableMeetings(s, p) : s.exits
}
export function willEscape(s: GameState, p: Player, step: Move) {
  return (
    !needsMeeting(s, p) &&
    s.exits.includes(step.to) &&
    (!needsStamp(s, p) || step.path.some((n) => s.ops.checkpoints.includes(n)))
  )
}
export function routeBonus(s: GameState, p: Player, step: Move, changes: number) {
  if (step.path.length && availableMeetings(s, p).includes(p.station)) {
    p.visits = [...p.visits, p.station]
    log(
      s,
      'skill',
      p.name + ' 在' + p.station + '完成联络 ' + p.visits.length + '/' + meetingGoal(s),
      'runner',
      'runner',
    )
  }
  if (s.map.mode === 'express' && changes >= 2) {
    receive(s, p, { charge: 1 })
    log(s, 'skill', p.name + ' 连续换乘，技能冷却缩短 1 轮', p.side, p.side)
  }
  if (needsStamp(s, p) && step.path.some((n) => s.ops.checkpoints.includes(n))) {
    p.ticket = true
    const teammate = following(s, p.side)
    if (teammate && teammate !== p && onBoard(teammate)) receive(s, teammate, { savePass: 1 })
    log(
      s,
      'skill',
      p.name +
        ' 完成验票' +
        (teammate && teammate !== p ? '，为' + teammate.name + '争取到一次免费换乘' : ''),
      p.side,
      p.side,
    )
  }
}
