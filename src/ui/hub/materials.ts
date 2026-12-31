import { roles } from '../../game/roles'

export const disciplines = ['speed', 'routes', 'supply', 'support', 'intel'] as const
export const auxiliaries = ['metal', 'power', 'optic', 'logic', 'fiber'] as const
export const families = [...disciplines, ...auxiliaries] as const
export type Family = (typeof families)[number]
export type Tier = 1 | 2 | 3 | 4
export type Material = `${Family}-${Tier}`
export type Stock = Partial<Record<Material, number>>
export const branches: Record<Family, { label: string; color: string; names: string[] }> = {
  speed: { label: '机动', color: '#50ebd3', names: ['制动弹簧', '轴承组件', '高速轮组', '磁浮动力芯'] },
  routes: { label: '线路', color: '#7ac8ff', names: ['轨距尺', '道岔模块', '联锁机组', '全域调度台'] },
  supply: { label: '物资', color: '#ffd065', names: ['票纸卷', '验票器', '精密分拣机', '自动配给舱'] },
  support: { label: '支援', color: '#ff988a', names: ['绝缘带', '应急电源', '救援机臂', '生命维持舱'] },
  intel: { label: '情报', color: '#c69bff', names: ['铜线圈', '短波天线', '相控阵列', '量子接收器'] },
  metal: { label: '冶金', color: '#95c2db', names: ['钛砂', '轻合金锭', '记忆合金', '超导框架'] },
  power: { label: '能源', color: '#aee569', names: ['碳棒', '储能电芯', '脉冲电容', '聚变电池'] },
  optic: { label: '光学', color: '#81e3ff', names: ['石英片', '偏光镜组', '光谱仪', '全息投影仪'] },
  logic: { label: '运算', color: '#9b9eff', names: ['硅晶片', '逻辑板', '协处理器', '神经矩阵'] },
  fiber: { label: '纤维', color: '#ffb06c', names: ['树脂丝', '防护织带', '复合纤维', '仿生织层'] },
}
export const tierNames = ['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ']
export const materialKey = (type: Family, tier: Tier): Material => `${type}-${tier}`
export const materials = families.flatMap((type) =>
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
// Rewards and prices share an economy unit. Wallets, receipts and orders use
// actual credit amounts. Other rewards (manuals, tickets) use their own counts.
export const creditsPerUnit = 100
export const credits = (units: number) => units * creditsPerUnit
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
// Each row selects a different pair of workshops for its profession. Explicit
// names keep an existing specialist's bill stable when the roster is extended.
const workshopPairs: [string, string, string, string, string][] = [
  ['swift', 'guide', 'lucky', 'medic', 'scout'],
  ['comet', 'ink', 'amber', 'bandage', 'moon'],
  ['skater', 'bridge', 'lark', 'swallow', 'rime'],
  ['kite', 'compass', 'mint', 'lamp', 'crane'],
  ['pilot', 'ferry', 'dealer', 'clock', 'tide'],
  ['hound', 'dispatch', 'ace', 'guard', 'radar'],
  ['lynx', 'matrix', 'judge', 'bastion', 'infra'],
  ['ram', 'helm', 'fox', 'copper', 'nova'],
  ['vanguard', 'sleeper', 'doctor', 'flame', 'sonar'],
  ['falcon', 'engineer', 'heart', 'outpost', 'lens'],
]
const pairIndices = [
  [0, 1],
  [0, 2],
  [0, 3],
  [0, 4],
  [1, 2],
  [1, 3],
  [1, 4],
  [2, 3],
  [2, 4],
  [3, 4],
]
export function upgradeStock(role: string, tier: Tier): Stock {
  const [left, right] = pairIndices[workshopPairs.findIndex((row) => row.includes(role))]
  const part = (index: number) => auxiliaries[(index + tier - 1) % auxiliaries.length]
  return {
    ...components(role, tier, tier < 3 ? 2 : 1),
    [materialKey(part(left), tier)]: 1,
    [materialKey(part(right), tier === 4 ? 3 : tier)]: 1,
  }
}

// Combine parts from different workshops. Every dependency is strictly lower
// tier, so the whole recipe tree is reachable from first-tier supplies.
const blends: Record<Family, [Family, Family]> = {
  speed: ['metal', 'power'],
  routes: ['logic', 'metal'],
  supply: ['fiber', 'logic'],
  support: ['power', 'fiber'],
  intel: ['optic', 'logic'],
  metal: ['speed', 'power'],
  power: ['intel', 'supply'],
  optic: ['support', 'metal'],
  logic: ['routes', 'optic'],
  fiber: ['supply', 'support'],
}
export function recipeFor(id: Material): Stock {
  const m = materialById[id]
  if (!m || !m.source) return {}
  const [a, b] = blends[m.type]
  const previous = (m.tier - 1) as Tier
  return {
    [m.source]: 2,
    [materialKey(a, previous)]: 1,
    [materialKey(b, m.tier === 4 ? 2 : 1)]: m.tier === 2 ? 1 : 2,
  }
}
export function craftLimit(stock: Stock, id: Material) {
  const parts = stockEntries(recipeFor(id))
  return parts.length
    ? Math.min(
        ...parts.map(([key, n]) => Math.floor((stock[key] ?? 0) / n)),
        Number.MAX_SAFE_INTEGER - (stock[id] ?? 0),
      )
    : 0
}
export function craft<T extends Supplies>(h: T, id: Material, quantity: number): T {
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > craftLimit(h.stock, id)) return h
  const delta: Stock = { [id]: quantity }
  for (const [key, n] of stockEntries(recipeFor(id))) delta[key] = -quantity * n
  return supply(h, { stock: delta })
}
