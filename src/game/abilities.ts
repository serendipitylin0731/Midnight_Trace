import { mastery } from './mastery'
import { roles } from './roles'
import { cards } from './cards'
import { isInterchange } from './rail'
import { dieSize, nearAlly, byGate } from './passives'
import type { Effect, GameState } from './types'

export type Condition =
  'tracked' | 'miss' | 'low' | 'hub' | 'normal' | 'locked' | 'alone' | 'nearGate' | 'bigHand'
export interface Ability {
  id: string
  name: string
  desc: string
  cooldown: number
  effect: Effect
  when?: Condition
}
type Spec = [id: string, name: string, desc: string, cooldown: number, effect: Effect, when?: Condition]
const specs: Spec[] = [
  // Starting personal skill, organization skills and the two common alternatives.
  ['swift', '折光步', '本次 +1 点，首次付费换乘免费。', 4, { points: 1, pass: 1 }],
  [
    'guide',
    '抄表',
    '骰面至少为 2，每次换乘减 2 点。换线则下次行动点 +1。',
    4,
    { dice: 'two', discount: 2, after: 'refund' },
  ],
  ['lucky', '重开彩券', '重掷取高，另抽一张道具。', 4, { dice: 'best', draw: 1 }],
  [
    'medic',
    '空投包',
    '自己获得护盾，下一名队友清除减速并获得 1 点。',
    3,
    { shield: true, gift: { clean: true, bonus: 1 } },
  ],
  ['scout', '夜行衣', '抽一张道具，本次免费换乘一次，移动后隐身。', 4, { draw: 1, cloak: true, pass: 1 }],
  ['comet', '燃点', '本次 +3 点，到站后公开位置，下次 −1 点。', 5, { points: 3, expose: true, bonus: -1 }],
  ['skater', '滑行线', '本次普通线路每第 2 站免费，但整次只能直行。', 4, { stride: 2, direct: true }],
  ['kite', '引风', '本次 +1 点。不换线且走至少 3 站，下次 +1 点。', 4, { points: 1, after: 'straight' }],
  ['pilot', '越障', '从换乘站出发。本次 +2 点，但到站后公开位置。', 4, { points: 2, expose: true }, 'hub'],
  ['ink', '空白车票', '本次免费换乘两次，另送下家一张重掷卡。', 4, { pass: 2, gift: { card: 'reroll' } }],
  [
    'bridge',
    '临时天桥',
    '每次换乘减 1 点，连接每站 1 点，另加 1 点。',
    5,
    { discount: 1, connector: true, points: 1 },
  ],
  [
    'compass',
    '定向',
    '骰面不超过 2 时，改为至少 3 点，首次付费换乘免费。',
    4,
    { dice: 'three', pass: 1 },
    'low',
  ],
  [
    'ferry',
    '夜渡',
    '连接每站 1 点，普通线路每第 3 站免费，到站后隐身。',
    4,
    { connector: true, stride: 3, cloak: true },
  ],
  ['amber', '封存', '抽一张道具。本次领取机会站奖励则下次行动点 +1。', 3, { draw: 1, after: 'loot' }],
  ['lark', '加演', '下家下次 +1 点，自己本次移动后隐身。', 4, { gift: { bonus: 1 }, cloak: true }],
  [
    'mint',
    '薄荷糖',
    '清除减速，自己重掷取高，同时为下家补盾。',
    3,
    { clean: true, dice: 'best', gift: { shield: true } },
  ],
  ['dealer', '押大', '弃最后一张手牌，将骰面改为最大。', 5, { payment: 'discard', dice: 'max' }],
  [
    'bandage',
    '急救箱',
    '自己获得护盾并重掷取高。若到达机会站，下次 +1 点。',
    4,
    { shield: true, dice: 'best', after: 'loot' },
  ],
  ['swallow', '投递', '自己获得护盾，送给下家一张加速卡。', 6, { shield: true, gift: { card: 'boost' } }],
  [
    'lamp',
    '守夜',
    '全体在场队友及自己获得护盾，下家额外缩短 1 轮冷却。',
    4,
    { team: { shield: true }, gift: { charge: 1 } },
  ],
  ['clock', '拨针', '下家主动技能提前 2 轮就绪。自己骰面至少为 2。', 3, { gift: { charge: 2 }, dice: 'two' }],
  ['moon', '月蚀', '本次 +1 点，到站后隐身。仅在普通站可用。', 3, { points: 1, cloak: true }, 'normal'],
  ['rime', '白霜', '使对方下一名行动者下次 −2 点，到站后隐身。', 4, { delay: 2, cloak: true }],
  [
    'crane',
    '纸分身',
    '出发站留假人 2 轮，自己到站后隐身，给下家一张假人卡。',
    4,
    { echo: 'decoy', cloak: true, gift: { card: 'decoy' } },
  ],
  [
    'tide',
    '退潮',
    '骰面至少为 2，若落在普通站则隐身，另抽一张道具。',
    4,
    { dice: 'two', after: 'grace', draw: 1 },
  ],

  ['hound', '长追', '本次 +2 点，但只能沿当前线直行。未选过线可任选一条。', 4, { points: 2, direct: true }],
  [
    'dispatch',
    '绿灯调度',
    '自己和下家各免下一次换乘费，本次扫描增幅 +1。',
    4,
    { pass: 1, gift: { savePass: 1 }, radar: 1 },
  ],
  ['ace', '精算', '将骰面改为至少 3。到达换乘站则缩短 1 轮冷却。', 4, { dice: 'three', after: 'cool' }],
  [
    'guard',
    '阵地',
    '获得护盾，本次扫描增幅 +2，停在换乘站下次 +1 点。',
    4,
    { shield: true, radar: 2, after: 'junction' },
  ],
  [
    'radar',
    '全频',
    '重掷取高，本次扫描增幅 +3，下家下一次扫描增幅 +1。',
    4,
    { dice: 'best', radar: 3, gift: { signal: 1 } },
  ],
  [
    'lynx',
    '突袭令',
    '有显形目标或近两轮扫到信号时，行动点 +1 并免首次付费换乘。',
    3,
    { points: 1, pass: 1 },
    'locked',
  ],
  ['ram', '重锤', '本次 +2 点，下次 −1 点，同时获得护盾。', 5, { points: 2, bonus: -1, shield: true }],
  [
    'vanguard',
    '破晓',
    '从普通站发车。本次 +1 点，若走至少 4 站则再抽一张道具。',
    3,
    { points: 1, after: 'distance' },
    'normal',
  ],
  ['falcon', '高空侦察', '本次扫描增幅 +2，并在普通线路每第 3 站免费。', 4, { radar: 2, stride: 3 }],
  [
    'matrix',
    '并行运算',
    '最多免费换乘两次，并为下家提供 2 格扫描增幅。',
    4,
    { pass: 2, gift: { signal: 2 } },
  ],
  ['helm', '领航', '行动点 +1，停在换乘站下次行动点 +1。', 4, { points: 1, after: 'junction' }],
  ['sleeper', '快速道岔', '每次换乘减 1，普通线路每第 3 站免费。', 4, { discount: 1, stride: 3 }],
  [
    'engineer',
    '临时便道',
    '连接每站 1 点，骰面至少为 2，首次付费换乘免费。',
    4,
    { connector: true, dice: 'two', pass: 1 },
  ],
  ['judge', '限行令', '下一名对手下次 −1 点，自己重掷取高。', 4, { delay: 1, dice: 'best' }],
  ['fox', '障眼法', '使下一名对手主动技能冷却延后 1 轮，自己抽两张道具。', 5, { fatigue: 1, draw: 2 }],
  [
    'doctor',
    '试剂',
    '有一半几率获得 2 点和护盾，另一半获得 1 点和免费换乘。',
    5,
    {
      rollChance: [
        { points: 2, shield: true },
        { points: 1, pass: 1 },
      ],
    },
  ],
  [
    'heart',
    '底牌',
    '需要至少两张手牌。弃最后一张，获得 2 点并为下家补盾。',
    4,
    { payment: 'discard', points: 2, gift: { shield: true } },
    'bigHand',
  ],
  [
    'bastion',
    '补给墙',
    '获得护盾和一张换乘卡，并给下家一张护盾卡。',
    3,
    { shield: true, card: 'transfer', gift: { card: 'shield' } },
  ],
  ['copper', '反震', '消耗护盾，行动点 +2，扫描增幅 +1。', 4, { payment: 'shield', points: 2, radar: 1 }],
  [
    'flame',
    '灭火通道',
    '清除自己和队友减速。下家下次 +1 点，自己免费换乘一次。',
    4,
    { team: { clean: true }, pass: 1, gift: { bonus: 1 } },
  ],
  [
    'outpost',
    '远哨',
    '本次扫描增幅和行动点各 +1，下家技能提前 1 轮。',
    4,
    { radar: 1, gift: { charge: 1 }, points: 1 },
  ],
  [
    'infra',
    '红外扫街',
    '行动点 +1，每次换乘减 1 点。未装备鉴别器时为下次扫描装载热成像。',
    4,
    { points: 1, scanFilter: 'heat', discount: 1 },
  ],
  [
    'nova',
    '星标',
    '本次扫描增幅 +1，下一名队友下次免费换乘且加 1 点。',
    4,
    { radar: 1, gift: { bonus: 1, savePass: 1 } },
  ],
  [
    'sonar',
    '回声叠加',
    '队友都获得下次扫描增幅 +1，自己本次额外获得 2 格增幅。',
    5,
    { team: { signal: 1 }, radar: 2 },
  ],
  [
    'lens',
    '快门',
    '骰面至少为 2，本次扫描增幅 +2，停到机会站下次 +1 点。',
    4,
    { radar: 2, dice: 'two', after: 'loot' },
  ],

  ['rush', '换挡', '本次行动点 +2。下次行动点 −1。', 4, { points: 2, bonus: -1 }],
  [
    'chart',
    '双程月票',
    '本次和下次各免首次付费换乘。本次换线则下次行动点 +1。',
    3,
    { pass: 1, savePass: 1, after: 'refund' },
  ],
  ['luck', '即开即用', '抽一张道具，本次骰面 1 点时改为 2 点。', 3, { draw: 1, dice: 'two' }],
  [
    'care',
    '互助',
    '自己和下家各缩短 1 轮冷却并获得护盾。下家另抽一张道具。',
    4,
    { shield: true, charge: 1, gift: { shield: true, charge: 1, draw: 1 } },
  ],
  [
    'veil',
    '谢幕',
    '骰面至少为 2，到站后隐身，下一名对手下次行动点 −1。',
    3,
    { cloak: true, delay: 1, dice: 'two' },
  ],
  [
    'chase',
    '轻装',
    '本次行动点 +1，普通线路每第 3 站免费，只能直行。',
    4,
    { points: 1, stride: 3, direct: true },
  ],
  ['tower', '联动道岔', '每次换乘减 2 点。下家抽一张道具。', 4, { discount: 2, gift: { draw: 1 } }],
  ['law', '回收证物', '重掷取高并使下一名对手技能延后 1 轮。', 5, { dice: 'best', fatigue: 1 }],
  [
    'wall',
    '固守',
    '本次扫描增幅和行动点各 +1，自己和下家各获护盾。',
    4,
    { points: 1, radar: 1, shield: true, gift: { shield: true } },
  ],
  ['wave', '波束', '本次扫描增幅 +2，骰面至少为 3。', 4, { radar: 2, dice: 'three' }],
  ['pace', '稳步', '本次行动点 +1。', 3, { points: 1 }],
  [
    'assist',
    '交棒',
    '下一名队友下次行动点 +1，自己本次首次付费换乘免费。',
    4,
    { pass: 1, gift: { bonus: 1 } },
  ],
]
for (const [id, [name, desc, cooldown, effect, when]] of Object.entries(mastery))
  specs.push(['master-' + id, name, desc, cooldown, effect, when])
export const skillType = (role: string, skill: string) =>
  skill === role ? '专属' : skill.startsWith('master-') ? '精研' : skill === roles[role].org ? '组织' : '通用'
export const abilities: Record<string, Ability> = Object.fromEntries(
  specs.map(([id, name, desc, cooldown, effect, when]) => [id, { id, name, desc, cooldown, effect, when }]),
)
export function skillChoices(role: string) {
  const { rank, org, style } = roles[role]
  const expert = 'master-' + role
  switch (rank) {
    case 'B':
      return [role]
    case 'A':
      return [role, expert]
    case 'S':
      return [role, org, expert]
    case 'SR':
      return [role, org, style === 'supply' || style === 'support' ? 'assist' : 'pace', expert]
  }
}
export function unlockLevels(role: string) {
  const levels = { B: [1], A: [1, 3], S: [1, 2, 4], SR: [1, 2, 3, 5] }
  return levels[roles[role].rank]
}
export function equipped(role: string, saved?: string) {
  return saved && skillChoices(role).includes(saved) ? saved : role
}
export function unmet(s: GameState, when?: Condition): string {
  const p = s.players[s.turn]
  switch (when) {
    case 'tracked':
      if (!p.revealed) return '需要自己已暴露'
      break
    case 'miss':
      if (!s.intel.reports.some((c) => c.round >= s.round - 2 && !c.count)) return '最近三轮内需要有空扫描'
      break
    case 'low':
      if (s.die > 2) return '需要骰面不超过 2'
      break
    case 'hub':
      if (!isInterchange(s.map, p.station)) return '需要在换乘站发动'
      break
    case 'normal':
      if (isInterchange(s.map, p.station)) return '需要在普通站发动'
      break
    case 'locked':
      if (
        !s.intel.reports.some((c) => c.round >= s.round - 1 && c.count > 0) &&
        !s.players.some((q) => q.side === 'runner' && q.revealed && !q.captured && !q.escaped)
      )
        return '本轮或上轮须有信号或目标显形'
      break
    case 'alone':
      if (nearAlly(s, p)) return '需要 2 站内没有队友'
      break
    case 'nearGate':
      if (!byGate(s, p)) return '需要身处撤离站附近'
      break
    case 'bigHand':
      if (p.hand.length < 2) return '至少持有两张道具'
      break
  }
  return ''
}
export function unavailable(s: GameState, e: Effect) {
  const p = s.players[s.turn]
  if (e.echo === 'handoff' && s.meetings.length > 0 && !p.visits.length) return '需要先完成联络'
  if (e.payment === 'discard' && !p.hand.length) return '需要弃一张手牌'
  if (e.payment === 'shield' && !p.shield) return '需要先获得护盾'
  if (e.dice === 'max' && s.die >= dieSize(s)) return '骰面已达最大'
  if ((e.cloak && s.mods.expose) || (e.expose && s.mods.cloak)) return '隐身和暴露不能同时生效'
  // A free pass received automatically is optional. It must not disable a
  // character's straight-line skill. Preserve explicit card/skill commitments.
  const committed =
    (s.cast && abilities[p.ability]?.effect.pass) ||
    s.playedCards?.some((id) => cards[id].effect.pass) ||
    (s.usedCard && cards[s.usedCard].effect.pass)
  if ((e.direct && committed) || (e.pass && s.mods.direct)) return '直行与换乘效果冲突'
  return ''
}
export function skillBlock(s: GameState) {
  const p = s.players[s.turn],
    a = abilities[p.ability]
  if (!a) return '未装配技能'
  if (s.cast) return '本次已发动技能'
  if (s.round === 1 && p.ready === 2) return '第 2 轮就绪，充能可提前'
  if (p.ready > s.round) return '还需 ' + (p.ready - s.round) + ' 轮'
  if (s.phase !== 'move') return '先掷骰，再发动'
  return unmet(s, a.when) || unavailable(s, a.effect)
}
export function canCast(s: GameState) {
  return !skillBlock(s)
}
