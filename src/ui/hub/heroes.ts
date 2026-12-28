import { roleIds, roles } from '../../game/roles'
import { skillChoices } from '../../game/abilities'
import { maxLevel, knownSkills, type Roster, type Member } from '../../game/availability'
import type { Side } from '../../game/types'
import { randomUnit } from './collection'

export const heroIds = [...roleIds('runner'), ...roleIds('hunter')]
export const starterHeroes = [
  ...roleIds('runner').slice(0, 5),
  ...roleIds('hunter').slice(0, 5),
  'lynx',
  'engineer',
  'lens',
]
export const focusChance = 20
export const guarantee = 5
export interface Materials {
  manuals: number
  chips: number
}
export interface Supplies extends Materials {
  tickets: number
}
export interface Price extends Materials {
  copies: number
}
export const prices: Price[] = [
  { copies: 1, manuals: 10, chips: 2 },
  { copies: 3, manuals: 26, chips: 5 },
  { copies: 7, manuals: 60, chips: 10 },
  { copies: 12, manuals: 110, chips: 18 },
]
export type CardResult = 'new' | 'copy' | 'recycled'
export interface RecruitDrop {
  id: string
  result: CardResult
  number: number
  at: number
  target: boolean
  guaranteed: boolean
}
export interface Heroes extends Supplies {
  units: Roster
  target: Record<Side, string>
  misses: Record<Side, number>
  total: number
  journal: RecruitDrop[]
}
export const isHero = (id: string) => typeof id === 'string' && Object.hasOwn(roles, id)
export const baseUnit = (id: string): Member => ({ level: 1, copies: 0, ability: id })
export const remaining = (level: number) => prices.slice(level - 1).reduce((sum, p) => sum + p.copies, 0)
export const bonus: Materials = { manuals: 4, chips: 0 }
export const chipDrops = [2, 1] as const
export const dailyChips = chipDrops.reduce<number>((total, n) => total + n, 0)
export function todayChips(games: number) {
  const collected = chipDrops.slice(0, games).reduce<number>((total, n) => total + n, 0)
  return { collected, next: chipDrops[games] ?? 0, left: dailyChips - collected }
}
// Show real stock for any future level, without charging it or promising
// a specific draw. The calendar projection counts only full game rewards.
export function trainingPlan(h: Heroes, id: string, goal: number, games: number) {
  const unit = h.units[id]
  const level = unit?.level ?? 1
  const cost = prices
    .slice(level - 1, goal - 1)
    .reduce<Price>(
      (a, b) => ({ copies: a.copies + b.copies, manuals: a.manuals + b.manuals, chips: a.chips + b.chips }),
      { copies: 0, manuals: 0, chips: 0 },
    )
  const missing = {
    copies: Math.max(0, cost.copies - (unit?.copies ?? 0)),
    manuals: Math.max(0, cost.manuals - h.manuals),
    chips: Math.max(0, cost.chips - h.chips),
  }
  const today = todayChips(games)
  const futureDays = Math.ceil(Math.max(0, missing.chips - today.left) / dailyChips)
  const cards = missing.copies + Number(!unit)
  const cap = cards ? cards * guarantee - h.misses[roles[id].side] : 0
  return { cost, missing, futureDays, cap, today }
}
export const ownedCount = (h: Heroes) => Object.keys(h.units).length
export const trained = (h: Heroes) => Object.values(h.units).reduce((n, v) => n + (v?.level ?? 1) - 1, 0)
export const readyUpgrade = (h: Heroes, id: string) => {
  const unit = h.units[id],
    price = unit && prices[unit.level - 1]
  return Boolean(
    price && unit && unit.copies >= price.copies && h.manuals >= price.manuals && h.chips >= price.chips,
  )
}
export function newHeroes(legacy: string[] = []): Heroes {
  const units: Roster = {}
  for (const id of [...starterHeroes, ...legacy]) if (isHero(id)) units[id] = baseUnit(id)
  return {
    units,
    tickets: 10,
    manuals: 3,
    chips: 0,
    target: { runner: 'crane', hunter: 'infra' },
    misses: { runner: 0, hunter: 0 },
    total: 0,
    journal: [],
  }
}
export function supply(h: Heroes, { tickets = 0, manuals = 0, chips = 0 }: Partial<Supplies>): Heroes {
  return { ...h, tickets: h.tickets + tickets, manuals: h.manuals + manuals, chips: h.chips + chips }
}
// Only mutate a private copy during a multi-draw or a chapter grant. The
// first copy recruits a hero, subsequent ones stay with that same hero.
function deposit(h: Heroes, id: string): CardResult {
  const unit = h.units[id]
  if (!unit) {
    h.units[id] = baseUnit(id)
    return 'new'
  }
  if (unit.copies >= remaining(unit.level)) {
    h.manuals += bonus.manuals
    h.chips += bonus.chips
    return 'recycled'
  }
  h.units[id] = { ...unit, copies: unit.copies + 1 }
  return 'copy'
}
export function grantHero(h: Heroes, id: string) {
  if (!isHero(id)) throw Error('未知的特员奖励')
  const next = { ...h, units: { ...h.units } }
  const result = deposit(next, id)
  return { next, result }
}
export type HeroAction =
  | { type: 'target'; id: string }
  | { type: 'recruit'; side: Side; count: 1 | 10; target: string; expectedTotal: number }
  | { type: 'upgrade'; id: string; level: number }
  | { type: 'equip'; id: string; skill: string }
export function handleHero(h: Heroes, action: HeroAction, at: number, random = randomUnit): Heroes {
  if (action.type === 'recruit') {
    const { count, side, target, expectedTotal } = action
    if (
      (side !== 'runner' && side !== 'hunter') ||
      !isHero(target) ||
      roles[target].side !== side ||
      h.target[side] !== target ||
      expectedTotal !== h.total ||
      (count !== 1 && count !== 10) ||
      count > h.tickets
    )
      return h
    const others = roleIds(side).filter((id) => id !== target)
    const next = {
      ...h,
      tickets: h.tickets - count,
      units: { ...h.units },
      misses: { ...h.misses },
      journal: h.journal.slice(),
    }
    for (let i = 0; i < count; i++) {
      const guaranteed = next.misses[side] >= guarantee - 1
      const hit = guaranteed || random() * 100 < focusChance
      const id = hit ? target : others[Math.floor(random() * others.length)]
      const result = deposit(next, id)
      next.misses[side] = hit ? 0 : next.misses[side] + 1
      next.journal.unshift({ id, result, number: ++next.total, at, target: hit, guaranteed })
    }
    next.journal = next.journal.slice(0, 50)
    return next
  }
  const { id } = action
  if (!isHero(id)) return h
  const unit = h.units[id]
  switch (action.type) {
    case 'target': {
      const side = roles[id].side
      return id === h.target[side] ? h : { ...h, target: { ...h.target, [side]: id } }
    }
    case 'equip':
      if (!unit || !knownSkills(id, h.units).includes(action.skill) || action.skill === unit.ability) return h
      return { ...h, units: { ...h.units, [id]: { ...unit, ability: action.skill } } }
    case 'upgrade': {
      if (!unit || unit.level !== action.level || !readyUpgrade(h, id)) return h
      const price = prices[unit.level - 1]
      const promoted = { ...unit, level: unit.level + 1, copies: unit.copies - price.copies }
      return {
        ...h,
        manuals: h.manuals - price.manuals,
        chips: h.chips - price.chips,
        units: { ...h.units, [id]: promoted },
      }
    }
  }
}
export function checkedHeroes(raw: Heroes | undefined): Heroes {
  const h = newHeroes()
  if (!raw) return h
  const valid = (n: number, limit = Number.MAX_SAFE_INTEGER) =>
    Number.isSafeInteger(n) && n >= 0 && n <= limit
  for (const key of ['tickets', 'manuals', 'chips', 'total'] as const) if (valid(raw[key])) h[key] = raw[key]
  for (const [id, entry] of Object.entries(raw.units ?? {})) {
    if (!isHero(id) || !entry || !valid(entry.level, maxLevel) || entry.level < 1) continue
    const level = entry.level
    const copies = valid(entry.copies) ? Math.min(remaining(level), entry.copies) : 0
    const ability = skillChoices(id).slice(0, level).includes(entry.ability) ? entry.ability : id
    h.units[id] = { level, copies, ability }
  }
  for (const side of ['runner', 'hunter'] as const) {
    const id = raw.target?.[side],
      n = raw.misses?.[side]
    if (isHero(id) && roles[id].side === side) h.target[side] = id
    if (valid(n, guarantee - 1) && n <= h.total) h.misses[side] = n
  }
  if (Array.isArray(raw.journal))
    h.journal = raw.journal
      .slice(0, 50)
      .filter(
        (r) =>
          r &&
          isHero(r.id) &&
          h.units[r.id] &&
          valid(r.number, h.total) &&
          r.number > 0 &&
          valid(r.at, 8640000000000000) &&
          ['new', 'copy', 'recycled'].includes(r.result) &&
          typeof r.target === 'boolean' &&
          typeof r.guaranteed === 'boolean' &&
          (!r.guaranteed || r.target),
      )
      .map(({ id, result, number, at, target, guaranteed }) => ({
        id,
        result,
        number,
        at,
        target,
        guaranteed,
      }))
  return h
}
