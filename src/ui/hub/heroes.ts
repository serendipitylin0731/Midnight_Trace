import { roles, type Rank } from '../../game/roles'
import { maxLevel, knownSkills, type Roster, type Member } from '../../game/availability'
import { randomUnit } from './collection'
import { beginner, bannerById, bonusRate, drawCost, guarantee, highGuarantee, roll } from './banners'
import {
  upgradeStock,
  credits,
  keys,
  loot,
  payable,
  supply,
  checkedStock,
  stockEntries,
  type Supplies,
  type Tier,
} from './materials'
export { heroIds, guarantee } from './banners'
export { supply, type Supplies } from './materials'

export const starterHeroes = ['swift', 'hound']
export const lessonHeroes = ['guide', 'scout', 'dispatch', 'guard']
const cardCosts: Record<Rank, number[]> = {
  B: [1, 2, 3, 4],
  A: [1, 1, 2, 3],
  S: [1, 1, 1, 2],
  SR: [1, 1, 1, 1],
}
export interface Price extends Supplies {
  copies: number
}
export function priceAt(id: string, level: number): Price {
  if (!Number.isInteger(level) || level < 1 || level >= maxLevel) throw new RangeError('无此晋升阶段')
  const i = level - 1
  return {
    copies: cardCosts[roles[id].rank][i],
    ...loot({
      manuals: [8, 18, 36, 60][i],
      chips: [1, 3, 7, 12][i],
      coins: credits([12, 22, 38, 56][i]),
      stock: upgradeStock(id, level as Tier),
    }),
  }
}
export type CardResult = 'new' | 'copy' | 'recycled'
export interface RecruitDrop {
  id: string
  result: CardResult
  number: number
  at: number
  target: boolean
  guaranteed: boolean
  highGuaranteed?: boolean
  banner?: string
  costume?: string
}
export interface Heroes extends Supplies {
  units: Roster
  pity: number
  dry: number
  total: number
  firstTrainUsed: boolean
  journal: RecruitDrop[]
}
export const isHero = (id: string) => typeof id === 'string' && Object.hasOwn(roles, id)
export const baseUnit = (id: string): Member => ({ level: 1, copies: 0, ability: id })
export const remaining = (id: string, level: number) =>
  cardCosts[roles[id].rank].slice(level - 1).reduce((sum, v) => sum + v, 0)
export const bonus = { manuals: 4, chips: 1 }
export const chipDrops = [2, 1] as const
export const dailyChips = chipDrops.reduce<number>((total, n) => total + n, 0)
export function todayChips(games: number) {
  const collected = chipDrops.slice(0, games).reduce<number>((total, n) => total + n, 0)
  return { collected, next: chipDrops[games] ?? 0, left: dailyChips - collected }
}
export function trainingPlan(h: Heroes, id: string, goal: number) {
  const unit = h.units[id]
  let cost: Price = { copies: 0, ...loot() }
  for (let lv = unit?.level ?? 1; lv < goal && lv < maxLevel; lv++) {
    const price = priceAt(id, lv)
    cost = supply(cost, price)
    cost.copies += price.copies
  }
  const missing: Price = { copies: Math.max(0, cost.copies - (unit?.copies ?? 0)), ...loot() }
  for (const key of keys) missing[key] = Math.max(0, cost[key] - h[key])
  for (const [key, n] of stockEntries(cost.stock))
    if (n > (h.stock[key] ?? 0)) missing.stock[key] = n - (h.stock[key] ?? 0)
  return { cost, missing }
}
export const ownedCount = (h: Heroes) => Object.keys(h.units).length
export const trained = (h: Heroes) => Object.values(h.units).reduce((n, v) => n + (v?.level ?? 1) - 1, 0)
export function readyUpgrade(h: Heroes, id: string) {
  const unit = isHero(id) && h.units[id]
  if (!unit || unit.level >= maxLevel) return false
  const price = priceAt(id, unit.level)
  return unit.copies >= price.copies && payable(h, price)
}
export function newHeroes(legacy: string[] = []): Heroes {
  const units: Roster = {}
  for (const id of [...starterHeroes, ...legacy]) if (isHero(id)) units[id] = baseUnit(id)
  return {
    ...loot({ tickets: 3, manuals: 3 }),
    units,
    pity: 0,
    dry: 0,
    total: 0,
    firstTrainUsed: false,
    journal: [],
  }
}
function deposit(h: Heroes, id: string): CardResult {
  const unit = h.units[id]
  if (!unit) {
    h.units[id] = baseUnit(id)
    return 'new'
  }
  if (unit.copies >= remaining(id, unit.level)) {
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
  | { type: 'recruit'; banner: string; count: 1 | 10; expectedTotal: number }
  | { type: 'upgrade'; id: string; level: number }
  | { type: 'equip'; id: string; skill: string }
export function handleHero(
  h: Heroes,
  action: HeroAction,
  at: number,
  random = randomUnit,
  owned: string[] = [],
): Heroes {
  if (action.type === 'recruit') {
    const { count, banner, expectedTotal } = action,
      b = bannerById(banner)
    if (
      !b ||
      expectedTotal !== h.total ||
      (count !== 1 && count !== 10) ||
      drawCost(banner, count) > h.tickets
    )
      return h
    const first = b === beginner
    if (first && (count !== 10 || h.firstTrainUsed)) return h
    const next = {
      ...h,
      firstTrainUsed: first || h.firstTrainUsed,
      tickets: h.tickets - drawCost(banner, count),
      units: { ...h.units },
      journal: h.journal.slice(),
    }
    let extra = b.bonus && !owned.includes(b.bonus) ? b.bonus : undefined
    let misses = 0
    for (let i = 0; i < count; i++) {
      const { rank, ...choice } = roll(b, first ? misses : next.pity, next.dry, random)
      const result = deposit(next, choice.id)
      if (first) misses = rank === 'SR' ? 0 : misses + 1
      else {
        next.pity = rank === 'SR' ? 0 : next.pity + 1
        next.dry = rank === 'SR' || rank === 'S' ? 0 : next.dry + 1
      }
      const drop: RecruitDrop = { ...choice, result, number: ++next.total, at, banner }
      if (extra && random() * 100 < bonusRate) {
        drop.costume = extra
        extra = undefined
      }
      next.journal.unshift(drop)
    }
    next.journal = next.journal.slice(0, 50)
    return next
  }
  const { id } = action
  if (!isHero(id)) return h
  const unit = h.units[id]
  switch (action.type) {
    case 'equip':
      if (!unit || !knownSkills(id, h.units).includes(action.skill) || action.skill === unit.ability) return h
      return { ...h, units: { ...h.units, [id]: { ...unit, ability: action.skill } } }
    case 'upgrade': {
      if (!unit || unit.level !== action.level || !readyUpgrade(h, id)) return h
      const price = priceAt(id, unit.level)
      const promoted = { ...unit, level: unit.level + 1, copies: unit.copies - price.copies }
      return { ...supply(h, price, -1), units: { ...h.units, [id]: promoted } }
    }
  }
}
export function checkedHeroes(raw: Heroes | undefined): Heroes {
  let h = newHeroes()
  if (!raw) return h
  const valid = (n: number, limit = Number.MAX_SAFE_INTEGER) =>
    Number.isSafeInteger(n) && n >= 0 && n <= limit
  for (const key of [...keys, 'total'] as const) if (valid(raw[key])) h[key] = raw[key]
  h.stock = checkedStock(raw.stock)
  for (const [id, entry] of Object.entries(raw.units ?? {})) {
    if (!isHero(id) || !entry || !valid(entry.level, maxLevel) || entry.level < 1) continue
    const level = entry.level
    const copies = valid(entry.copies) ? Math.min(remaining(id, level), entry.copies) : 0
    const ability = knownSkills(id, { [id]: entry }).includes(entry.ability) ? entry.ability : id
    h.units[id] = { level, copies, ability }
  }
  if (valid(raw.pity, guarantee - 1)) h.pity = raw.pity
  if (valid(raw.dry, highGuarantee - 1)) h.dry = raw.dry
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
          typeof r.guaranteed === 'boolean',
      )
      .map(({ id, result, number, at, target, guaranteed, highGuaranteed, banner, costume }) => {
        const b = banner && bannerById(banner)
        return {
          id,
          result,
          number,
          at,
          target,
          guaranteed,
          ...(b
            ? {
                highGuaranteed: !!highGuaranteed,
                banner: b.id,
                ...(costume && costume === b.bonus ? { costume } : {}),
              }
            : {}),
        }
      })
  h.firstTrainUsed = raw.firstTrainUsed === true || h.journal.some((d) => d.banner === beginner.id)
  return h
}
