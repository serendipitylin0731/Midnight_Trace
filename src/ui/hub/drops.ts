import { random } from '../../game/random'
import type { BoardMap } from '../../game/types'
import { boards, scaleOf } from '../../maps/catalog'
import {
  credits,
  families,
  materialById,
  materialKey,
  type Material,
  type Family,
  type Stock,
} from './materials'

// The three featured workshops are authored per board. All ten remain
// obtainable, so no upgrade requires playing a particular mode.
const specialties: Record<string, [Family, Family, Family]> = {
  'shanghai-full': ['logic', 'routes', 'optic'],
  'guangzhou-night': ['supply', 'fiber', 'power'],
  'beijing-express': ['routes', 'intel', 'speed'],
  'shenzhen-full': ['power', 'logic', 'intel'],
  'chengdu-orbit': ['fiber', 'support', 'supply'],
  'chongqing-orbit': ['metal', 'routes', 'power'],
  'hangzhou-relay': ['optic', 'logic', 'fiber'],
  'wuhan-orbit': ['speed', 'metal', 'routes'],
  'nanjing-express': ['intel', 'optic', 'logic'],
  'xian-night': ['support', 'metal', 'supply'],
  'changsha-full': ['power', 'speed', 'optic'],
  'zhengzhou-express': ['routes', 'supply', 'metal'],
  'suzhou-relay': ['fiber', 'optic', 'logic'],
  'tianjin-night': ['metal', 'power', 'support'],
  'qingdao-full': ['optic', 'support', 'intel'],
  'ningbo-relay': ['supply', 'routes', 'fiber'],
  'shijiazhuang-night': ['support', 'power', 'routes'],
  'xuzhou-express': ['speed', 'fiber', 'metal'],
  'wuxi-full': ['logic', 'speed', 'supply'],
  'nanning-night': ['intel', 'supply', 'support'],
  'nanchang-relay': ['speed', 'logic', 'power'],
}

const grades = { 小型: [78, 20, 2], 中型: [72, 24, 4], 大型: [68, 26, 6] }
export const materialRolls = { 小型: 1, 中型: 2, 大型: 3 }
export function fieldPayout(map: BoardMap, result: 'loss' | 'draw' | 'mixed' | 'win') {
  const size = materialRolls[scaleOf(map)]
  const outcome = { loss: 0, draw: 1, mixed: 1, win: 2 }[result]
  return {
    rolls: size + outcome,
    coins: credits(size + outcome + Number(size === 3 && outcome === 2)),
    manuals: 1 + size + outcome,
  }
}
export function dropProfile(map: BoardMap) {
  const focus = specialties[map.id] ?? specialties['shanghai-full']
  const order = [...focus, ...families.filter((x) => !focus.includes(x))]
  return {
    tiers: grades[scaleOf(map)],
    rows: order.map((type, i) => ({ type, chance: [38, 24, 10][i] ?? 4 })),
  }
}
export function bestMaps(id: Material) {
  const { tier, type } = materialById[id]
  if (tier === 4) return []
  return boards
    .map(({ board }) => {
      const { rows, tiers } = dropProfile(board)
      const familyChance = rows.find((r) => r.type === type)!.chance
      return { title: board.title, chance: (familyChance * tiers[tier - 1]) / 100 }
    })
    .sort((a, b) => b.chance - a.chance)
    .slice(0, 3)
}

// Read the same integer percentages the player sees on the map screen.
function pick(weights: number[], roll: number) {
  for (let pos = 0; pos < weights.length; pos++) {
    if (roll < weights[pos]) return pos
    roll -= weights[pos]
  }
  throw new RangeError('材料概率表不完整')
}
export function mapDrops(map: BoardMap, runId: string, draws: number): Stock {
  const { rows, tiers } = dropProfile(map)
  const weights = rows.map((x) => x.chance)
  // A new game id supplies fresh randomness even on the same board seed.
  // A repeated settlement produces the same loot without advancing game RNG.
  const stream = { seed: 0 }
  for (const c of runId) stream.seed = (Math.imul(stream.seed, 31) + c.charCodeAt(0)) >>> 0
  const stock: Stock = {}
  for (let i = 0; i < draws; i++) {
    const row = rows[pick(weights, random(stream, 100))]
    const tier = ([1, 2, 3] as const)[pick(tiers, random(stream, 100))]
    const id = materialKey(row.type, tier)
    stock[id] = (stock[id] ?? 0) + 1
  }
  return stock
}
