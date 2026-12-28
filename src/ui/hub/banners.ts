import { roles, roleIds, type Rank } from '../../game/roles'

export interface Banner {
  id: string
  title: string
  subtitle: string
  color: string
  sr: string
  s: [string, string]
  bonus?: string
}
export const banners: Banner[] = [
  {
    id: 'lantern',
    title: '灯火逆行',
    subtitle: '从人海里捞出一枚好运。',
    color: '#ffb76e',
    sr: 'lucky',
    s: ['skater', 'fox'],
    bonus: 'skin-lucky',
  },
  {
    id: 'beacon',
    title: '深雾航标',
    subtitle: '穿过白雾，听见第一声回响。',
    color: '#94caff',
    sr: 'radar',
    s: ['compass', 'ace'],
    bonus: 'skin-radar',
  },
  {
    id: 'crescent',
    title: '无声轨迹',
    subtitle: '在两次月升之间，藏起脚步。',
    color: '#d1abff',
    sr: 'moon',
    s: ['rime', 'infra'],
  },
]
export const heroIds = [...roleIds('runner'), ...roleIds('hunter')]
export const bannerById = (id: string) => banners.find((b) => b.id === id)
export const skinPool = (id: string) => banners.find((b) => b.bonus === id)
export const featuredIds = (b: Banner) => [b.sr, ...b.s]
export const guarantee = 50
export const highGuarantee = 10
export const fares = { 1: 3, 10: 28 } as const
export const baseRates = { SR: 2, S: 9, A: 30, B: 59 } as const
export const upRates = { SR: 60, S: 70 }
export const bonusRate = 4
export function rates(pity: number, dry: number): Record<Rank, number> {
  if (pity >= guarantee - 1) return { SR: 100, S: 0, A: 0, B: 0 }
  if (dry >= highGuarantee - 1) return { SR: baseRates.SR, S: 100 - baseRates.SR, A: 0, B: 0 }
  return baseRates
}
const choose = (list: string[], random: () => number) => list[Math.floor(random() * list.length)]
export function roll(b: Banner, pity: number, dry: number, random: () => number) {
  const odds = rates(pity, dry)
  const roll = random() * 100
  const rank =
    roll < odds.SR ? 'SR' : roll < odds.SR + odds.S ? 'S' : roll < odds.SR + odds.S + odds.A ? 'A' : 'B'
  const tier = heroIds.filter((id) => roles[id].rank === rank)
  const up = rank === 'SR' ? [b.sr] : rank === 'S' ? b.s : []
  const target = (rank === 'SR' || rank === 'S') && random() * 100 < upRates[rank]
  const id = choose(target ? up : tier.filter((id) => !up.includes(id)), random)
  return { rank, id, target, guaranteed: pity >= guarantee - 1, highGuaranteed: dry >= highGuarantee - 1 }
}
