import { roles, teams, type Organization, type Rank } from '../../game/roles'
import { maxLevel, knownSkills, type Roster, type Member } from '../../game/availability'
import { randomUnit } from './collection'
import { beijingDay } from './calendar'
import { beginner, bannerById, bonusRate, drawCost, guarantee, highGuarantee, roll } from './banners'
import {
  upgradeStock,
  credits,
  keys,
  loot,
  payable,
  supply,
  checkedStock,
  materialById,
  stockEntries,
  type Supplies,
  type Tier,
} from './materials'
export { heroIds, guarantee } from './banners'
export { supply, type Supplies } from './materials'

export const starterHeroes = ['swift', 'hound']
export const lessonHeroes = ['guide', 'scout', 'dispatch', 'guard']
// Trading uses vouchers and never advances recruitment pity.
export const voucherYield: Record<Rank, number> = { B: 2, A: 6, S: 24, SR: 100 }
export const voucherPrice: Record<Rank, number> = { B: 10, A: 40, S: 160, SR: 640 }

// Each shift starts with the day's SR. The last pair adds one B from
// each faction three days away from its regular appearance.
const shifts: readonly (readonly string[])[] = [
  ['lucky', 'skater', 'guide', 'medic', 'ace', 'vanguard', 'matrix', 'flame', 'comet', 'engineer'],
  ['radar', 'falcon', 'guard', 'ram', 'compass', 'scout', 'kite', 'mint', 'bridge', 'sleeper'],
  ['moon', 'amber', 'ferry', 'lamp', 'fox', 'helm', 'outpost', 'lynx', 'pilot', 'lens'],
  ['bastion', 'infra', 'heart', 'engineer', 'dealer', 'bandage', 'ink', 'comet', 'medic', 'flame'],
  ['crane', 'clock', 'bridge', 'tide', 'doctor', 'sonar', 'dispatch', 'sleeper', 'mint', 'ram'],
  ['nova', 'judge', 'lens', 'copper', 'rime', 'lark', 'swallow', 'pilot', 'lamp', 'lynx'],
]
export function tradeRoster(day: number) {
  return shifts[((day % shifts.length) + shifts.length) % shifts.length]
}
export function daysToTrade(id: string, day: number) {
  for (let n = 0; n < shifts.length; n++) if (tradeRoster(day + n).includes(id)) return n
}
export type Price = Supplies
export function priceAt(id: string, level: number): Price {
  if (!Number.isInteger(level) || level < 1 || level >= maxLevel) throw new RangeError('无此晋升阶段')
  const i = level - 1
  return loot({
    manuals: [8, 18, 36, 60][i],
    chips: [1, 3, 7, 12][i],
    coins: credits([12, 22, 38, 56][i]),
    stock: upgradeStock(id, level as Tier),
  })
}
// Older recruitment journals record automatic exchanges. Never replay them on import.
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
  vouchers: number
  units: Roster
  pity: number
  dry: number
  total: number
  firstTrainUsed: boolean
  journal: RecruitDrop[]
}
export const isHero = (id: string) => typeof id === 'string' && Object.hasOwn(roles, id)
export const baseUnit = (id: string): Member => ({ level: 1, copies: 0, ability: id })
export const bonus = { manuals: 4, chips: 1 }
export function dispatchOffers(id: string): { key: string; name: string; goods: Supplies }[] {
  if (!isHero(id)) return []
  const materials = ([1, 2] as const).flatMap((tier) =>
    stockEntries(upgradeStock(id, tier)).map(([key]) => ({
      key,
      name: materialById[key].name,
      goods: loot({ stock: { [key]: tier === 1 ? 4 : 1 } }),
    })),
  )
  return [...materials, { key: 'training', name: '培养补给', goods: loot(bonus) }]
}
export const chipDrops = [2, 1] as const
export const dailyChips = chipDrops.reduce<number>((total, n) => total + n, 0)
export function todayChips(games: number) {
  const collected = chipDrops.slice(0, games).reduce<number>((total, n) => total + n, 0)
  return { collected, next: chipDrops[games] ?? 0, left: dailyChips - collected }
}
export function trainingPlan(h: Heroes, id: string, goal: number) {
  const unit = h.units[id]
  let cost = loot()
  for (let lv = unit?.level ?? 1; lv < goal && lv < maxLevel; lv++) cost = supply(cost, priceAt(id, lv))
  const missing = loot()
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
  return payable(h, priceAt(id, unit.level))
}
export function newHeroes(legacy: string[] = []): Heroes {
  const units: Roster = {}
  for (const id of [...starterHeroes, ...legacy]) if (isHero(id)) units[id] = baseUnit(id)
  return {
    ...loot({ tickets: 3, manuals: 3 }),
    vouchers: 0,
    units,
    pity: 0,
    dry: 0,
    total: 0,
    firstTrainUsed: false,
    journal: [],
  }
}
function deposit(h: Heroes, id: string): 'new' | 'copy' {
  const unit = h.units[id]
  if (!unit) {
    h.units[id] = baseUnit(id)
    return 'new'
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
  | { type: 'dispatchSupply'; id: string; key: string; previous: number }
  | { type: 'activateBond'; id: string; org: Organization; previous: number }
  | { type: 'convertCopies'; id: string; quantity: number; previous: number; balance: number }
  | { type: 'redeemHero'; id: string; day: number; balance: number; previous: number }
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
  const { side, rank } = roles[id]
  // Match the balances shown in the confirmation, including a second tab
  // spending a card on a different action before this one is confirmed.
  if (
    (action.type === 'convertCopies' || action.type === 'redeemHero') &&
    (action.balance !== h.vouchers || !Number.isSafeInteger(h.vouchers) || h.vouchers < 0)
  )
    return h
  switch (action.type) {
    case 'equip':
      if (!unit || !knownSkills(id, h.units).includes(action.skill) || action.skill === unit.ability) return h
      return { ...h, units: { ...h.units, [id]: { ...unit, ability: action.skill } } }
    case 'redeemHero': {
      const price = voucherPrice[rank]
      // -1 is a first unlock. If another tab has recruited the operator,
      // require the player to confirm the new same-name card reward.
      if (
        action.previous !== (unit?.copies ?? -1) ||
        (unit && !Number.isSafeInteger(unit.copies + 1)) ||
        h.vouchers < price ||
        action.day !== beijingDay(at) ||
        !tradeRoster(action.day).includes(id)
      )
        return h
      return grantHero({ ...h, vouchers: h.vouchers - price }, id).next
    }
    case 'activateBond':
    case 'convertCopies':
    case 'dispatchSupply': {
      if (!unit || unit.copies !== action.previous || !Number.isSafeInteger(unit.copies) || unit.copies < 1)
        return h
      if (action.type === 'activateBond') {
        const { org } = action
        if (!teams[side].includes(org) || unit.bonds?.includes(org)) return h
        const promoted = { ...unit, copies: unit.copies - 1, bonds: [...(unit.bonds ?? []), org] }
        return { ...h, units: { ...h.units, [id]: promoted } }
      }
      if (action.type === 'convertCopies') {
        const { quantity } = action
        if (!Number.isSafeInteger(quantity) || quantity <= 0 || quantity > unit.copies) return h
        const vouchers = h.vouchers + voucherYield[rank] * quantity
        if (!Number.isSafeInteger(vouchers)) return h
        return { ...h, vouchers, units: { ...h.units, [id]: { ...unit, copies: unit.copies - quantity } } }
      }
      const offer = dispatchOffers(id).find((item) => item.key === action.key)
      if (!offer) return h
      const next = supply(h, offer.goods)
      if (
        !Number.isSafeInteger(next.manuals) ||
        !Number.isSafeInteger(next.chips) ||
        stockEntries(offer.goods.stock).some(([key]) => !Number.isSafeInteger(next.stock[key]))
      )
        return h
      return { ...next, units: { ...h.units, [id]: { ...unit, copies: unit.copies - 1 } } }
    }
    case 'upgrade': {
      if (!unit || unit.level !== action.level || !readyUpgrade(h, id)) return h
      const price = priceAt(id, unit.level)
      const promoted = { ...unit, level: unit.level + 1 }
      return { ...supply(h, price, -1), units: { ...h.units, [id]: promoted } }
    }
  }
}
export function checkedHeroes(raw: Heroes | undefined): Heroes {
  let h = newHeroes()
  if (!raw) return h
  const valid = (n: number, limit = Number.MAX_SAFE_INTEGER) =>
    Number.isSafeInteger(n) && n >= 0 && n <= limit
  for (const key of [...keys, 'total', 'vouchers'] as const) if (valid(raw[key])) h[key] = raw[key]
  h.stock = checkedStock(raw.stock)
  for (const [id, entry] of Object.entries(raw.units ?? {})) {
    if (!isHero(id) || !entry || !valid(entry.level, maxLevel) || entry.level < 1) continue
    const level = entry.level
    const copies = valid(entry.copies) ? entry.copies : 0
    const ability = knownSkills(id, { [id]: entry }).includes(entry.ability) ? entry.ability : id
    const bonds = Array.isArray(entry.bonds)
      ? [...new Set(entry.bonds.filter((org) => teams[roles[id].side].includes(org)))]
      : []
    h.units[id] = { level, copies, ability, ...(bonds.length ? { bonds } : {}) }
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
