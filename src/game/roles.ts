import { cards } from './cards'
import type { CardId, Side } from './types'

export const teamName = { runner: '夜渡盟', hunter: '巡轨署' } as const

/** The numeric order is also the tile order in the original portrait atlases. */
export const ranks = ['B', 'A', 'S', 'SR'] as const
export type Rank = (typeof ranks)[number]
export const rankColor: Record<Rank, string> = { B: '#a7c5d9', A: '#68e6dd', S: '#ca98ff', SR: '#ffd264' }
const ranked: Record<Rank, string[]> = {
  B: [
    'swift',
    'medic',
    'comet',
    'pilot',
    'bridge',
    'mint',
    'lamp',
    'tide',
    'hound',
    'lynx',
    'ram',
    'sleeper',
    'engineer',
    'copper',
    'flame',
    'lens',
  ],
  A: [
    'guide',
    'scout',
    'kite',
    'ink',
    'ferry',
    'lark',
    'bandage',
    'swallow',
    'clock',
    'guard',
    'dispatch',
    'vanguard',
    'matrix',
    'helm',
    'judge',
    'heart',
    'outpost',
    'sonar',
  ],
  S: ['skater', 'compass', 'amber', 'dealer', 'rime', 'ace', 'falcon', 'doctor', 'fox', 'infra'],
  SR: ['lucky', 'moon', 'crane', 'radar', 'nova', 'bastion'],
}
export interface Role {
  rank: Rank
  name: string
  side: Side
  org: Organization
  skill: string
  desc: string
  openingCard?: CardId
  style: 'speed' | 'routes' | 'supply' | 'support' | 'intel'
}
export const organizations = {
  rush: { name: '流光社', motto: '列车进站前，先人一步。', color: '#4fe8c3', style: 'speed' },
  chart: { name: '绘路局', motto: '熟悉每一扇换乘门。', color: '#73beff', style: 'routes' },
  luck: { name: '幸运电台', motto: '在噪声里听见好运。', color: '#ffc460', style: 'supply' },
  care: { name: '灯塔互助会', motto: '只要还有一盏灯，就有人等你。', color: '#ffad96', style: 'support' },
  veil: { name: '夜幕剧团', motto: '让最后一班车带走影子。', color: '#c899ff', style: 'intel' },
  chase: { name: '赤隼机动队', motto: '踏准每一次关门铃。', color: '#ff6c71', style: 'speed' },
  tower: { name: '中枢调度局', motto: '没有两条无关的轨道。', color: '#ffac59', style: 'routes' },
  law: { name: '特勤事务所', motto: '细节里留着答案。', color: '#ff94ce', style: 'supply' },
  wall: { name: '磐石卫队', motto: '守住站台，也守住队友。', color: '#79baf9', style: 'support' },
  wave: { name: '回声研究所', motto: '所有波纹都指向源头。', color: '#b397ff', style: 'intel' },
} as const
export type Organization = keyof typeof organizations
export const teams: Record<Side, Organization[]> = {
  runner: ['rush', 'chart', 'luck', 'care', 'veil'],
  hunter: ['chase', 'tower', 'law', 'wall', 'wave'],
}
type Entry = [id: string, name: string, skill: string, desc: string, openingCard?: CardId]
const runners: Entry[] = [
  ['swift', '飞影', '疾行', '每 3 轮，从换乘站出发或掷出至少 2 时，行动点 +1。'],
  ['guide', '引路人', '抄近道', '偶数轮每次换乘少付 1 点。', 'transfer'],
  ['lucky', '锦鲤', '好运', '偶数轮最终骰面为 1 时行动点 +1。'],
  ['medic', '白鸽', '急救', '开局自带护盾。每 4 轮，有护盾时行动点 +1。'],
  ['scout', '夜猫', '潜行', '第 2 轮不使用道具就能在行动结束后自动隐身。'],

  ['comet', '流星', '破风', '第 1 轮掷出 1 或 2 时行动点 +1。之后每 4 轮，若上次走了至少 3 站，行动点 +1。'],
  ['skater', '滑轮', '借力', '上一轮只走了 0 或 1 站，本次行动点 +1。'],
  ['kite', '风筝', '顺风', '偶数轮，从普通站出发时，普通线路每第 3 站免费。'],
  ['pilot', '飞手', '疾风', '掷出最大点数时，本次首次付费换乘免费。'],

  ['ink', '墨客', '留白', '手牌少于两张时，奇数轮换乘少付 1 点，第 2 轮行动点 +1。'],
  ['bridge', '拱桥', '连廊', '从三线枢纽出发，换乘少付 1 点。偶数轮从三线枢纽出发或上次换了线，行动点 +1。'],
  ['compass', '罗盘', '校准', '上次行动换过线时，本次掷出 1 或 2，行动点 +1。'],
  ['ferry', '摆渡', '接船', '第 2、5、8… 轮首次付费换乘免费，站外步行和接驳每站只需 1 点。'],

  ['amber', '琥珀', '收藏家', '掷骰时有 3 张手牌，行动点 +1。第 3 轮抽一张道具。'],
  ['lark', '百灵', '点歌', '上次领取了机会，本次让下一名队友下次行动点 +1。'],
  ['mint', '薄荷', '清醒', '掷骰时若受到减速，清除减速。', 'reroll'],
  ['dealer', '骰师', '双六', '连续两轮最终骰面相同时行动点 +1，重掷也可触发。'],

  ['bandage', '绷带', '止疼', '每逢奇数轮，若没有护盾就获得护盾。若已有护盾且掷出 1，行动点 +1。'],
  ['swallow', '雨燕', '传书', '开局给下一名队友一张换乘卡，每 4 轮自己获得一张且行动点 +1。'],
  ['lamp', '暖灯', '守候', '队内首次有人离场后的下一次行动，获得护盾和 2 点行动点。'],
  ['clock', '钟摆', '报时', '每到第 3、6、9… 轮，主动技能提前 1 轮就绪，行动点 +1。'],

  ['moon', '月相', '朔望', '第 2、6、10… 轮移动后隐身。第 4、8、12… 轮换乘减 1 点。'],
  ['rime', '雾凇', '凝霜', '上次不超过 1 站时，本次行动点 +1 且到站后隐身。'],
  ['crane', '纸鸢', '折影', '掷出 1 时本次行动结束后隐身，并让主动技能提前 1 轮就绪。'],
  ['tide', '暗潮', '逆流', '若上一次行动后位置已暴露，本次行动点 +1。', 'decoy'],
]
const hunters: Entry[] = [
  ['hound', '猎犬', '追击', '每 3 轮行动点 +1。'],
  ['dispatch', '调度员', '调线', '偶数轮每次换乘少付 1 点。'],
  ['ace', '王牌', '稳健', '最终骰面为 1 时行动点 +1。'],
  ['guard', '铁卫', '防护', '开局自带护盾。吸收不利效果后，下次首次付费换乘免费。'],
  ['radar', '雷达', '侦测', '偶数轮扫描增幅 +1。无法看穿隐身。'],

  ['lynx', '猞猁', '突袭', '第 2、5、8… 轮从普通站出发时行动点 +1。'],
  ['ram', '赤角', '撞钟', '上次行动换过线，且本次掷出 1，额外获得 2 点行动点。'],
  ['vanguard', '先锋', '突进', '第 4、8、12… 轮首次付费换乘免费。', 'escalator'],
  ['falcon', '游隼', '俯冲', '奇数轮掷出最大点数时行动点 +1，否则第 4、8… 轮扫描增幅 +1。'],

  ['matrix', '矩阵', '并网', '在三线及以上枢纽掷骰时，扫描增幅 +1 且换乘减 1 点。'],
  ['helm', '舵手', '调头', '上次行动没有换线且走了至少 3 站，本次首次付费换乘免费。'],
  ['sleeper', '轨枕', '养路', '第 3、6、9… 轮，普通线路每第 3 站免费。'],
  ['engineer', '工匠', '架桥', '每次换乘减 1 点，但只在骰面为 1 或 2 时触发。'],

  ['judge', '法官', '裁决', '场上已有队友抓获目标时，每逢偶数轮行动点 +1。'],
  ['fox', '赤狐', '狐踪', '上次触发机会站，本次额外抽一张道具且扫描增幅 +1。'],
  ['doctor', '博士', '实验', '每 3 轮抽一张道具。手牌满时改为下次主动技能提前 1 轮。'],
  ['heart', '红桃', '暗牌', '上次用过道具，且掷出 1 或 2 时行动点 +1。', 'mirror'],

  ['bastion', '堡垒', '装甲', '第 1、4、7… 轮获得护盾和一次免费换乘。'],
  ['copper', '铜墙', '屏障', '开局下一名队友获得护盾。每 4 轮给自己和下家补盾。'],
  ['flame', '火线', '驰援', '距队友 2 站内掷出 1 时行动点 +1，独自行动的奇数轮扫描增幅 +1。'],
  ['outpost', '哨塔', '眺望', '从开放的撤离站或与其相邻的站出发，扫描增幅 +3，行动点 +1。'],

  ['infra', '红外', '热像', '上一次扫描没有信号，本次扫描增幅 +1。'],
  ['nova', '群星', '星图', '本轮或上轮扫到过信号时，每次换乘少付 1 点。'],
  ['sonar', '声呐', '余音', '掷出 1 时扫描增幅 +2，且让下一名队友下次扫描增幅 +1。'],
  ['lens', '摄影师', '连拍', '上次行动扫到信号，本次行动点 +1。', 'audit'],
]
export const roles: Record<string, Role> = {}
for (const side of ['runner', 'hunter'] as const) {
  const list = side === 'runner' ? runners : hunters
  for (const [i, [id, name, skill, trait, openingCard]] of list.entries()) {
    const org = teams[side][i < 5 ? i : Math.floor((i - 5) / 4)]
    const rank = ranks.find((k) => ranked[k].includes(id))
    if (!rank) throw Error('缺少特员职级 ' + id)
    const desc = openingCard ? '开局获得 1 张' + cards[openingCard].name + '。' + trait : trait
    roles[id] = { rank, side, name, org, skill, desc, openingCard, style: organizations[org].style }
  }
}
export function roleIds(side: Side) {
  return (side === 'runner' ? runners : hunters).map((r) => r[0])
}
