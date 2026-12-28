import { roleIds, roles } from '../../game/roles'
import { appearance, type Worn } from '../appearance'

export const kinds = {
  star: '特员皮肤',
  scene: '站台背景',
  die: '骰子',
  frame: '头像框',
  avatar: '头像',
} as const
export type Kind = keyof typeof kinds
export type Grade = 'SSR' | 'SR' | 'R' | '基础'
export interface Collectible {
  id: string
  kind: Kind
  grade: Grade
  name: string
  text: string
  accent: string
  high: string
  low: string
  ink: string
  role?: string
  file?: string
}
export const rarity: Record<Grade, string> = { SSR: '#ffcd58', SR: '#c4a0ff', R: '#71c9ff', 基础: '#a8bacb' }
export const exchange: Record<Grade, number> = { SSR: 200, SR: 60, R: 20, 基础: 0 }
export const duplicate: Record<Grade, number> = { SSR: 100, SR: 20, R: 5, 基础: 0 }
export const firstPity = 10,
  starPity = 40,
  rarePity = 10
export const baseRates = { SSR: 3, SR: 17, R: 80 }
export const starter = {
  star: 'courier',
  scene: 'concourse',
  die: 'taxi',
  frame: 'platform',
  avatar: 'portrait-swift',
}
const set: Collectible[] = []
function illustration(
  kind: 'star' | 'scene',
  id: string,
  grade: Grade,
  name: string,
  text: string,
  accent: string,
  role?: string,
) {
  set.push({
    id,
    kind,
    grade,
    name,
    text,
    accent,
    role,
    file: id + '.webp',
    high: '#ffffff',
    low: accent,
    ink: '#030d18',
  })
}
illustration(
  'star',
  'courier',
  '基础',
  '飞影 · 夜行信使',
  '趁关门铃还没响，先甩掉身后的脚步声。',
  '#46f5d4',
  'swift',
)
illustration(
  'star',
  'tracker',
  '基础',
  '猎犬 · 赤隼特勤',
  '听到了吗？下一班列车上，少了一个人。',
  '#ff677c',
  'hound',
)
illustration('scene', 'concourse', '基础', '城市原景', '走进各城的专属站台，城市随大厅地图切换。', '#65d5ff')
illustration(
  'star',
  'sunrise',
  'SSR',
  '飞影 · 破晓特快',
  '穿过长夜的最后一条隧道，替城市追回第一束晨光。',
  '#ffd35a',
  'swift',
)
illustration(
  'star',
  'violet',
  'SSR',
  '猎犬 · 霓虹夜巡',
  '每一面车窗都是她的眼睛。午夜前，所有出口通向同一站。',
  '#da9bff',
  'hound',
)
const skinNotes: Record<string, string> = {
  lucky: '一枚代币、两张车票。她把最后一班车赶成了一场灯会。',
  scout: '找不到雪地里的脚印？抬头看，夜猫刚从高架桥栏杆上跃过。',
  radar: '雾里传来两声汽笛。她合上望远镜，已经知道下一站该守在哪里。',
  ace: '午夜场只剩三张票。看清他的手，也未必知道他会走哪条线。',
}
for (const [role, text] of Object.entries(skinNotes)) {
  const id = 'skin-' + role
  const look = appearance(role, id)
  illustration('star', id, 'SSR', roles[role].name + ' · ' + look.name, text, look.accent, role)
}
illustration(
  'scene',
  'tide',
  'SSR',
  '深海环线',
  '水下站台与所选城市的天际线交叠。列车驶入蓝色穹顶，气泡轻轻上浮。',
  '#49e4ff',
)
illustration(
  'scene',
  'petal',
  'SSR',
  '樱花始发站',
  '给所选城市的站台披上樱花。早班车从花雨里驶来。',
  '#ffb3d9',
)

function gear(
  kind: 'die' | 'frame',
  id: string,
  name: string,
  accent: string,
  high: string,
  low: string,
  ink = '#071b2a',
) {
  const grade = id === starter[kind] ? '基础' : 'SR'
  const text =
    kind === 'die'
      ? '装备后改变对局中的掷骰外观，点数与概率保持不变。'
      : '装备后显示在大厅和生涯的乘客头像周围。'
  set.push({ kind, id, grade, name, text, accent, high, low, ink })
}
gear('die', 'taxi', '计程黄', '#ffda52', '#fff5ac', '#e99808')
gear('die', 'lagoon', '碧海涡流', '#31e5cf', '#c9fff9', '#05898f')
gear('die', 'comet', '星轨蓝', '#2f7cfe', '#6ae8ff', '#253aaf', '#fff')
gear('die', 'hibiscus', '绯红信号', '#fa425f', '#ff9d91', '#ae1647', '#fff')
gear('die', 'dusk', '梦境紫', '#9966fa', '#dc9cff', '#4e23b5', '#fff')
gear('die', 'jade', '青柠汽水', '#97f355', '#eeff98', '#328943')
gear('die', 'inkstone', '暗金墨印', '#252e42', '#495470', '#080f1e', '#ffd971')
gear('die', 'porcelain', '白瓷青花', '#e2f8ff', '#fff', '#70bdff', '#1948a4')
gear('die', 'candy', '莓果冰沙', '#fd84b6', '#ffd5dd', '#cc529e', '#5d143c')
gear('frame', 'platform', '始发站', '#9bb2c9', '#eef9ff', '#374e68')
gear('frame', 'afterglow', '晨曦之翼', '#ffcc50', '#fff2a7', '#ec6c12')
gear('frame', 'prism', '棱镜折光', '#7af0ff', '#d7fbff', '#8754ee')
gear('frame', 'scarlet', '赤隼徽记', '#ff697d', '#ffb796', '#b2033d')
gear('frame', 'bamboo', '风过竹林', '#4cf5a0', '#d4ff97', '#009b88')
gear('frame', 'spark', '电光回廊', '#6089ff', '#7bffff', '#6616d7')
gear('frame', 'cotton', '花见时刻', '#ffa5c6', '#fff5d5', '#e3549d')
gear('frame', 'indigo', '紫晶星芒', '#ca8aff', '#fea5fe', '#7037fc')
gear('frame', 'ice', '极地银翼', '#dceaff', '#fff', '#8ebbe0')

for (const role of [...roleIds('runner'), ...roleIds('hunter')]) {
  const agent = roles[role]
  const accent = appearance(role).accent
  set.push({
    id: 'portrait-' + role,
    role,
    kind: 'avatar',
    grade: ['swift', 'hound'].includes(role) ? '基础' : 'R',
    name: agent.name,
    text: '用于乘客头像。可在「特员招募」选择阵营，招募对应特员。',
    accent,
    high: '#fff',
    low: accent,
    ink: '#08141d',
  })
}

export const collection = [...set].sort(
  (a, b) => ['SSR', 'SR', 'R', '基础'].indexOf(a.grade) - ['SSR', 'SR', 'R', '基础'].indexOf(b.grade),
)
export const byId: Record<string, Collectible> = Object.fromEntries(collection.map((t) => [t.id, t]))
export const featured = collection.filter((t) => t.grade === 'SSR')
export const basic = collection.filter((t) => t.grade === '基础').map((t) => t.id)
const rare = collection.filter((t) => t.grade === 'SR')
const regular = collection.filter((t) => t.grade === 'R')
export type Draw = { id: string; refunded: number; number: number; at: number }
export type Inventory = {
  passes: number
  pieces: number
  owned: string[]
  // Older saves used one lobby illustration. Remember the most recently worn tile for compatibility.
  equipped: Record<Kind, string>
  showcase: string
  skins: Worn
  wish: string
  total: number
  pity: number
  rarePity: number
  journal: Draw[]
}
export function initialItems(): Inventory {
  return {
    passes: 10,
    pieces: 0,
    owned: basic.slice(),
    equipped: { ...starter },
    showcase: 'swift',
    skins: {},
    wish: featured[0].id,
    total: 0,
    pity: 0,
    rarePity: 0,
    journal: [],
  }
}
export function toStar(items: Inventory) {
  return (items.total === items.pity ? firstPity : starPity) - items.pity
}
export function chances(items: Inventory) {
  if (toStar(items) <= 1) return { SSR: 100, SR: 0, R: 0 }
  if (items.rarePity >= rarePity - 1) return { SSR: baseRates.SSR, SR: 100 - baseRates.SSR, R: 0 }
  return baseRates
}
// This isolated source is never passed to the match referee, board seeds or local opponents.
export function randomUnit() {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296
}
export function redeem(items: Inventory, count: 1 | 10, now: number, random = randomUnit): Inventory {
  if ((count !== 1 && count !== 10) || items.passes < count || !featured.some((t) => t.id === items.wish))
    return items
  const next = {
    ...items,
    passes: items.passes - count,
    owned: items.owned.slice(),
    journal: items.journal.slice(),
  }
  for (let i = 0; i < count; i++) {
    const odds = chances(next)
    const toss = random() * 100
    const pool = toss < odds.SSR ? [byId[next.wish]] : toss < odds.SSR + odds.SR ? rare : regular
    const pick = pool.length === 1 ? pool[0] : pool[Math.floor(random() * pool.length)]
    const refunded = next.owned.includes(pick.id) ? duplicate[pick.grade] : 0
    if (!refunded) next.owned.push(pick.id)
    next.pieces += refunded
    next.total++
    next.pity = pick.grade === 'SSR' ? 0 : next.pity + 1
    next.rarePity = pick.grade === 'R' ? next.rarePity + 1 : 0
    next.journal.unshift({ id: pick.id, number: next.total, refunded, at: now })
  }
  next.journal = next.journal.slice(0, 50)
  return next
}
export function wearing(items: Inventory, item: Collectible) {
  if (item.kind !== 'star') return items.equipped[item.kind] === item.id
  return items.skins[item.role!] === item.id
}
export function skinOf(items: Inventory, role: string) {
  return items.skins[role] ?? featured.find((t) => t.role === role)?.id
}
export function originalOutfit(items: Inventory, role: string): Inventory {
  if (!items.skins[role]) return items
  const skins = { ...items.skins }
  delete skins[role]
  return { ...items, skins }
}
export function changeItem(items: Inventory, op: 'swap' | 'wear' | 'wish', id: string): Inventory {
  if (!Object.hasOwn(byId, id)) return items
  const t = byId[id]
  if (op === 'wish') return t.grade === 'SSR' && items.wish !== id ? { ...items, wish: id } : items
  if (op === 'wear') {
    if (!items.owned.includes(id) || wearing(items, t)) return items
    if (t.kind === 'star') {
      const role = t.role!
      const equipped = { ...items.equipped, star: id }
      return { ...items, equipped, skins: { ...items.skins, [role]: id } }
    }
    return { ...items, equipped: { ...items.equipped, [t.kind]: id } }
  }
  const cost = exchange[t.grade]
  if (op !== 'swap' || !cost || items.pieces < cost || items.owned.includes(id)) return items
  return { ...items, pieces: items.pieces - cost, owned: [...items.owned, id] }
}
