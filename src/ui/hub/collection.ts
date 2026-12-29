import { roleIds, roles } from '../../game/roles'
import { skinPool } from './banners'
import { credits } from './materials'
import { appearance, type Worn } from '../appearance'
import { releases } from '../skinSeries'

export const kinds = {
  star: '特员皮肤',
  scene: '大厅天幕',
  die: '骰子',
  frame: '头像框',
  avatar: '头像',
} as const
export type Kind = keyof typeof kinds
export type Grade = 'SSR' | 'SR' | 'R' | '基础'
interface Art {
  id: string
  name: string
  text: string
  accent: string
  high: string
  low: string
  ink: string
  role?: string
  file?: string
}
export type Collectible = Art &
  ({ kind: 'star'; role: string; grade?: never } | { kind: Exclude<Kind, 'star'>; grade: Grade })
export const rarity: Record<Grade, string> = { SSR: '#ffcd58', SR: '#c4a0ff', R: '#71c9ff', 基础: '#a8bacb' }
export const exchange: Record<Grade, number> = { SSR: credits(24), SR: credits(10), R: credits(4), 基础: 0 }
export const starter = {
  scene: 'concourse',
  die: 'taxi',
  frame: 'plain',
  avatar: 'portrait-swift',
}
const set: Collectible[] = []
function illustration(
  kind: 'star' | 'scene',
  id: string,
  grade: Grade | undefined,
  name: string,
  text: string,
  accent: string,
  role?: string,
) {
  set.push({
    id,
    ...(kind === 'star' ? { kind, role: role! } : { kind, grade: grade!, role }),
    name,
    text,
    accent,
    file: kind === 'star' ? id + '.webp' : undefined,
    high: '#ffffff',
    low: accent,
    ink: '#030d18',
  })
}
illustration(
  'star',
  'courier',
  undefined,
  '飞影 · 夜行信使',
  '趁关门铃还没响，先甩掉身后的脚步声。',
  '#46f5d4',
  'swift',
)
illustration(
  'star',
  'tracker',
  undefined,
  '猎犬 · 赤隼特勤',
  '听到了吗？下一班列车上，少了一个人。',
  '#ff677c',
  'hound',
)
illustration('scene', 'concourse', '基础', '晴空', '天光照进站台，城市轮廓清晰可见。', '#65d5ff')
illustration(
  'star',
  'sunrise',
  undefined,
  '飞影 · 破晓特快',
  '穿过长夜的最后一条隧道，替城市追回第一束晨光。',
  '#ffd35a',
  'swift',
)
illustration(
  'star',
  'violet',
  undefined,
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
  illustration('star', id, undefined, roles[role].name + ' · ' + look.name, text, look.accent, role)
}
for (const [id, { story }] of Object.entries(releases)) {
  const role = id.slice('skin-'.length)
  const look = appearance(role, id)
  illustration('star', id, undefined, roles[role].name + ' · ' + look.name, story, look.accent, role)
}
illustration('scene', 'tide', 'SSR', '沿江细雨', '云层压低，斜雨掠过江面，站台倒映列车的灯光。', '#49e4ff')
illustration('scene', 'petal', 'SSR', '临江薄雾', '薄雾沿水岸升起，远处的楼群渐隐在天光里。', '#c4dfff')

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
      : id === 'plain'
        ? '使用特员原始头像，隐藏装饰边框。'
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
gear('frame', 'plain', '无边框', '#a0b8ca', '#aec8d7', '#2b4052')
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
    text: '用于乘客头像。获得对应特员后自动解锁。',
    accent,
    high: '#fff',
    low: accent,
    ink: '#08141d',
  })
}

export const collection = set
export const byId: Record<string, Collectible> = Object.fromEntries(set.map((t) => [t.id, t]))
export const basic = set.filter((t) => t.grade === '基础').map((t) => t.id)
export const costumesFor = (role: string) => set.filter((t) => t.kind === 'star' && t.role === role)
export const skinPrice = 16
export const performancePrice = 20
export const storeCurrency = (item: Collectible) => (item.kind === 'star' ? 'tickets' : 'coins')
// Permanent achievements share the same claim ledger as the original career tasks.
export const milestoneLoot: Readonly<Record<string, string>> = {
  'road-start': 'platform',
  'road-academy': 'afterglow',
  'road-trip': 'cotton',
  'road-escape': 'bamboo',
  'road-caught': 'scarlet',
  'road-lock': 'spark',
  'road-journey': 'prism',
  'road-career': 'indigo',
  'road-cities': 'ice',
  'road-job': 'jade',
  'road-court': 'dusk',
  'road-master': 'inkstone',
  'road-album': 'porcelain',
}
const earned = new Set(Object.values(milestoneLoot))
export const milestoneItems = (ids: string[]) => ids.flatMap((id) => milestoneLoot[id] ?? [])
export const storePrice = (item: Collectible) =>
  item.kind === 'star'
    ? skinPool(item.id)
      ? 0
      : releases[item.id]?.performance
        ? performancePrice
        : skinPrice
    : item.kind === 'avatar' || item.kind === 'frame' || earned.has(item.id)
      ? 0
      : exchange[item.grade]
export type Inventory = {
  owned: string[]
  equipped: typeof starter
  showcase: string
  // The two pins are independent of an operative's current match outfit.
  lobbyLook: string
  avatarLook: string
  skins: Worn
}
export function initialItems(): Inventory {
  return {
    owned: [...basic],
    equipped: { ...starter },
    showcase: 'swift',
    skins: {},
    lobbyLook: '',
    avatarLook: '',
  }
}
export function addItems(items: Inventory, ids: string[]) {
  const owned = new Set(items.owned)
  for (const id of ids) if (Object.hasOwn(byId, id)) owned.add(id)
  return owned.size === items.owned.length ? items : { ...items, owned: [...owned] }
}
export function unlockPortraits(items: Inventory, ids: string[]) {
  return addItems(
    items,
    ids.map((id) => 'portrait-' + id),
  )
}
export function randomUnit() {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296
}
export function wearing(items: Inventory, item: Collectible) {
  return item.kind === 'star' ? items.skins[item.role] === item.id : items.equipped[item.kind] === item.id
}
export function originalOutfit(items: Inventory, role: string): Inventory {
  if (!items.skins[role]) return items
  const skins = { ...items.skins }
  delete skins[role]
  return { ...items, skins }
}
export function ownLook(items: Inventory, id: string, variant: string) {
  const look = Object.hasOwn(byId, variant) && byId[variant]
  return (
    variant === '' || !!(look && look.kind === 'star' && look.role === id && items.owned.includes(variant))
  )
}
export function wearItem(items: Inventory, t: Collectible): Inventory {
  if (!items.owned.includes(t.id) || (wearing(items, t) && (t.kind !== 'avatar' || !items.avatarLook)))
    return items
  if (t.kind === 'star') return { ...items, skins: { ...items.skins, [t.role]: t.id } }
  return {
    ...items,
    equipped: { ...items.equipped, [t.kind]: t.id },
    ...(t.kind === 'avatar' ? { avatarLook: '' } : {}),
  }
}
