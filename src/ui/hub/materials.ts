import { roles, type Role } from '../../game/roles'

export const disciplines = ['speed', 'routes', 'supply', 'support', 'intel'] as const
type Style = Role['style']
export type Tier = 1 | 2 | 3 | 4
export type Material = `${Style}-${Tier}`
export type Stock = Partial<Record<Material, number>>
export const branches: Record<Style, { label: string; color: string; names: string[] }> = {
  speed: { label: '机动', color: '#50ebd3', names: ['制动弹簧', '轴承组件', '高速轮组', '磁浮动力芯'] },
  routes: { label: '线路', color: '#7ac8ff', names: ['轨距尺', '道岔模块', '联锁机组', '全域调度台'] },
  supply: { label: '物资', color: '#ffd065', names: ['票纸卷', '验票器', '精密分拣机', '自动配给舱'] },
  support: { label: '支援', color: '#ff988a', names: ['绝缘带', '应急电源', '救援机臂', '生命维持舱'] },
  intel: { label: '情报', color: '#c69bff', names: ['铜线圈', '短波天线', '相控阵列', '量子接收器'] },
}
export const tierNames = ['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ']
export const materialKey = (type: Style, tier: Tier): Material => `${type}-${tier}`
export const materials = disciplines.flatMap((type) =>
  branches[type].names.map((name, i) => {
    const tier = (i + 1) as Tier
    const id = materialKey(type, tier)
    return { id, name, tier, type, source: i > 0 ? materialKey(type, i as Tier) : undefined }
  }),
)
export const materialById = Object.fromEntries(materials.map((m) => [m.id, m])) as Record<
  Material,
  (typeof materials)[number]
>
export const stockEntries = (s: Stock) => Object.entries(s) as [Material, number][]
export function checkedStock(raw?: Stock): Stock {
  const result: Stock = {}
  for (const { id } of materials) {
    const n = raw?.[id]
    if (n && Number.isSafeInteger(n) && n > 0) result[id] = n
  }
  return result
}
export interface Supplies {
  tickets: number
  coins: number
  manuals: number
  chips: number
  stock: Stock
}
export const loot = (items: Partial<Supplies> = {}): Supplies => ({
  tickets: 0,
  coins: 0,
  manuals: 0,
  chips: 0,
  stock: {},
  ...items,
})
export const keys = ['tickets', 'coins', 'manuals', 'chips'] as const
export function supply<T extends Supplies>(h: T, items: Partial<Supplies>, sign: 1 | -1 = 1): T {
  const next = { ...h }
  for (const k of keys) next[k] += sign * (items[k] ?? 0)
  if (items.stock) {
    next.stock = { ...h.stock }
    for (const [id, n] of stockEntries(items.stock)) {
      const count = (next.stock[id] ?? 0) + sign * n
      if (count) next.stock[id] = count
      else delete next.stock[id]
    }
  }
  return next
}
export function payable(h: Supplies, cost: Partial<Supplies>) {
  return (
    keys.every((k) => h[k] >= (cost[k] ?? 0)) &&
    stockEntries(cost.stock ?? {}).every(([id, v]) => (h.stock[id] ?? 0) >= v)
  )
}
export const components = (role: string, tier: Tier, count: number): Stock => ({
  [materialKey(roles[role].style, tier)]: count,
})
export const recipe = 4
export function craft<T extends Supplies>(h: T, id: Material, quantity: number): T {
  const base = materialById[id]?.source
  if (
    !base ||
    !Number.isSafeInteger(quantity) ||
    quantity <= 0 ||
    quantity > Math.floor((h.stock[base] ?? 0) / recipe)
  )
    return h
  return supply(h, { stock: { [base]: -quantity * recipe, [id]: quantity } })
}
