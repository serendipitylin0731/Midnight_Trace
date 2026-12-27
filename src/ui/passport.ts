import { score } from '../game/score'
import { roles } from '../game/roles'
import type { Session } from './session'
import type { Player } from '../game/types'
import { contracts, localContract, progress } from './contracts'

export type Passport = {
  played: number
  miles: number
  roles: string[]
  boards: string[]
  wins: string[]
  badges: string[]
  latest: string[]
  tickets: string[]
  newTickets: string[]
}
export const emptyPassport = (): Passport => ({
  played: 0,
  miles: 0,
  roles: [],
  boards: [],
  wins: [],
  badges: [],
  latest: [],
  tickets: [],
  newTickets: [],
})
export type Badge = {
  name: string
  description: string
  test: (a: Session, local: Player[], record: Passport) => boolean
}
export const badges: Badge[] = [
  { name: '第一班车', description: '亲自完成一局', test: () => true },
  {
    name: '无人掉队',
    description: '以逃方身份全员撤离',
    test: ({ s }, ps) => ps.some((p) => p.side === 'runner') && score(s).percent === 100,
  },
  {
    name: '收网',
    description: '追方抓住全部逃跑者',
    test: ({ s }, ps) => ps.some((p) => p.side === 'hunter') && score(s).caught === s.settings.runners,
  },
  {
    name: '最后一班',
    description: '亲自在最后三轮撤离',
    test: ({ s }, ps) => ps.some((p) => p.escaped && p.retiredAt > s.settings.rounds - 3),
  },
  {
    name: '列车调度员',
    description: '一名玩家单局换线至少 4 次',
    test: (_, ps) => ps.some((p) => p.stats.changes >= 4),
  },
  {
    name: '雷达手',
    description: '单人单局精确锁定 4 次',
    test: (_, ps) => ps.some((p) => p.stats.locks >= 4),
  },
  {
    name: '两线合围',
    description: '单人单局抓获两名对手',
    test: (_, ps) => ps.some((p) => p.stats.catches >= 2),
  },
  {
    name: '沿途惊喜',
    description: '单人单局领取 3 次机会',
    test: (_, ps) => ps.some((p) => p.stats.finds >= 3),
  },
  {
    name: '极限换乘',
    description: '在换乘狂潮中使用 3 次技能',
    test: ({ s }, ps) => s.map.mode === 'express' && ps.some((p) => p.stats.skills >= 3),
  },
  {
    name: '持票通行',
    description: '完成验票且亲自撤离',
    test: (_, ps) => ps.some((p) => p.escaped && p.ticket),
  },
  { name: '沿线足迹', description: '亲自行进累计 100 站', test: (_, __, r) => r.miles >= 100 },
  {
    name: '跨组织合作',
    description: '操作过全部 10 个组织的角色',
    test: (_, __, r) => new Set(r.roles.map((k) => roles[k].org)).size === 10,
  },
  {
    name: '一城五夜',
    description: '完成同城五种赛制',
    test: ({ s }, _, r) => r.boards.filter((k) => k.startsWith(s.map.id.split('-')[0] + '-')).length === 5,
  },
  {
    name: '城市旅行家',
    description: '走遍 16 座城市',
    test: (_, __, r) => new Set(r.boards.map((k) => k.split('-')[0])).size >= 16,
  },
  { name: '全员出动', description: '亲自操作过 50 位角色', test: (_, __, r) => r.roles.length === 50 },
  {
    name: '两面高手',
    description: '在同一城市的同一赛制中分别以两方获胜',
    test: (_, __, r) =>
      r.boards.some((b) => r.wins.includes(b + ':runner') && r.wins.includes(b + ':hunter')),
  },
]
function merge(all: string[], ...names: string[]) {
  return [...new Set([...all, ...names])]
}
// Only compact counters and unique unlocks are retained. This is called once,
// on the transition to a finished match. A browser refresh cannot add visits.
export function stamp(record: Passport, match: Session) {
  const { s, humans, board } = match
  if (!s.winner || !humans.length) return record
  const people = s.players.filter((p) => humans.includes(p.id))
  const earned = people.flatMap((p) => {
    const c = localContract(s.map, p.side)
    return c && !record.tickets.includes(c.id) && progress(c, s, p, match.history).completed ? [c.id] : []
  })
  const r: Passport = {
    played: record.played + 1,
    miles: record.miles + people.reduce((n, p) => n + p.stats.stops, 0),
    boards: merge(record.boards, board),
    roles: merge(record.roles, ...people.map((p) => p.role)),
    wins: merge(record.wins, ...people.filter((p) => p.side === s.winner).map((p) => board + ':' + p.side)),
    badges: record.badges,
    latest: [],
    newTickets: merge([], ...earned),
    tickets: merge(record.tickets, ...earned),
  }
  r.latest = badges
    .filter((b) => !record.badges.includes(b.name) && b.test(match, people, r))
    .map((b) => b.name)
  r.badges = merge(record.badges, ...r.latest)
  return r
}

export function checkedPassport(saved: Passport): Passport {
  if (
    !saved ||
    ![saved.played, saved.miles].every((v) => Number.isSafeInteger(v) && v >= 0) ||
    ![saved.roles, saved.boards, saved.wins, saved.badges, saved.latest].every(
      (list) => Array.isArray(list) && list.every((s) => typeof s === 'string'),
    )
  )
    return emptyPassport()
  // Older passports do not have ticket fields. Keep existing stamps intact.
  const tickets = contracts
    .filter((c) => Array.isArray(saved.tickets) && saved.tickets.includes(c.id))
    .map((c) => c.id)
  const newTickets = tickets.filter((id) => Array.isArray(saved.newTickets) && saved.newTickets.includes(id))
  return { ...saved, roles: saved.roles.filter((id) => Object.hasOwn(roles, id)), tickets, newTickets }
}
