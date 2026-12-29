import { organizations, roles, teams, type Organization } from './roles'
import type { Effect, Side } from './types'

export interface Link {
  name: string
  orgs: [Organization, Organization]
  desc: string
  first: number
  every: number
  effect: Effect
}
type Pair = [name: string, desc: string, first: number, every: number, effect: Effect]
// Entries follow the upper triangle of each team's five organizations.
// The assigned partner is fixed at setup, even if that person later retires.
const runner: Pair[] = [
  ['双人接力', '首次付费换乘免费。若不换线走满 3 站，下次行动点 +1', 2, 4, { pass: 1, after: 'straight' }],
  ['绿波通行', '首次付费换乘免费', 2, 3, { pass: 1 }],
  ['公路电台', '获得加速卡', 3, 6, { card: 'boost' }],
  ['巡回救援', '获得护盾并清除减速', 2, 3, { shield: true, clean: true }],
  ['追风匿迹', '本次移动后隐身', 1, 4, { cloak: true }],
  ['一图两用', '行动点 +1，每次换乘少付 1 点', 2, 4, { discount: 1, points: 1 }],
  ['幸运车票', '获得换乘卡', 2, 4, { card: 'transfer' }],
  ['折返暖站', '下一名队友获得一次免费换乘', 1, 3, { gift: { savePass: 1 } }],
  ['暗门', '站外连接每站 1 点，换乘少付 1 点', 2, 4, { connector: true, discount: 1 }],
  ['点歌热线', '抽取一张道具', 1, 4, { draw: 1 }],
  ['应急频道', '为下家补盾并缩短其技能冷却 1 轮', 2, 4, { gift: { shield: true, charge: 1 } }],
  ['深夜节目', '获得一张隐身卡', 1, 5, { card: 'cloak' }],
  ['灯火相传', '让下家下次行动点 +1', 1, 5, { gift: { bonus: 1 } }],
  ['灯下黑', '获得护盾并在移动后隐身', 3, 5, { shield: true, cloak: true }],
  ['双重身份', '行动点 +1，主动技能提前 1 轮就绪', 2, 4, { charge: 1, points: 1 }],
]
const hunter: Pair[] = [
  ['交叉追击', '行动点 +1', 4, 6, { points: 1 }],
  ['直达调令', '每次换乘少付 1 点', 2, 4, { discount: 1 }],
  ['联合取证', '获得一张重掷卡', 2, 5, { card: 'reroll' }],
  ['破阵', '给下家一次免费换乘和护盾', 2, 5, { gift: { savePass: 1, shield: true } }],
  ['空地协同', '扫描增幅 +2', 1, 4, { radar: 2 }],
  ['分线合流', '首次付费换乘免费', 3, 4, { pass: 1 }],
  ['临检', '抽一张道具', 2, 4, { draw: 1 }],
  ['值班替换', '下一名队友的技能冷却缩短 1 轮', 2, 3, { gift: { charge: 1 } }],
  ['调频', '扫描增幅 +1，换乘少付 1 点', 3, 4, { radar: 1, discount: 1 }],
  ['档案互通', '主动技能提前 1 轮就绪', 3, 4, { charge: 1 }],
  ['特别通行', '获得换乘卡和护盾', 3, 6, { card: 'transfer', shield: true }],
  ['声纹比对', '下一名队友扫描增幅 +2', 1, 3, { gift: { signal: 2 } }],
  ['铜墙铁壁', '清除减速并补充护盾', 1, 3, { shield: true, clean: true }],
  ['防区雷达', '获得护盾并使扫描增幅 +1', 2, 3, { shield: true, radar: 1 }],
  [
    '多点测距',
    '首次付费换乘免费，本次和下家的扫描增幅均 +1',
    1,
    3,
    { radar: 1, gift: { signal: 1 }, pass: 1 },
  ],
]
export const links: Link[] = []
const pairs = new Map<string, Link>()
for (const side of ['runner', 'hunter'] as Side[]) {
  const options = teams[side]
  const rows = side === 'runner' ? runner : hunter
  let k = 0
  for (let i = 0; i < options.length; i++)
    for (let j = i; j < options.length; j++) {
      const [name, desc, first, every, effect] = rows[k++]
      const [a, b] = [options[i], options[j]]
      const link: Link = { name, orgs: [a, b], desc, first, every, effect }
      pairs.set(a + b, link)
      pairs.set(b + a, link)
      links.push(link)
    }
}
export function pairingByOrg(role: string, org: Organization) {
  if (!roles[role]) return
  return pairs.get(roles[role].org + org)
}
export function pairing(role: string, partner: string) {
  if (roles[partner]) return pairingByOrg(role, roles[partner].org)
}
export function linkDetail(t: Link) {
  return '第 ' + t.first + ' 轮起，每 ' + t.every + ' 轮' + t.desc + '。'
}
export function linkNames(t: Link) {
  return t.orgs.map((k) => organizations[k].name).join(' × ')
}
export function linkActive(t: Link, round: number) {
  return round >= t.first && (round - t.first) % t.every === 0
}
