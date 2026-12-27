import type { Side } from './types'

export interface Role {
  name: string
  side: Side
  skill: string
  desc: string
}

// Order also determines the default lineup for each team.
export const roles: Record<string, Role> = {
  swift: {
    name: '飞影',
    side: 'runner',
    skill: '疾行',
    desc: '每 3 回合，若从换乘站出发或骰面至少为 2，行动点 +1。',
  },
  guide: {
    name: '引路人',
    side: 'runner',
    skill: '抄近道',
    desc: '奇数轮在普通站掷出 1 时行动点 +1。偶数轮换乘少付 1 点，最低为 0。',
  },
  lucky: { name: '锦鲤', side: 'runner', skill: '好运', desc: '偶数回合最终骰面为 1 时行动点 +1。' },
  medic: {
    name: '白鸽',
    side: 'runner',
    skill: '急救',
    desc: '开局自带护盾。第 4、8、12… 回合有护盾时行动点 +1。',
  },
  scout: {
    name: '夜猫',
    side: 'runner',
    skill: '潜行',
    desc: '轮流探测模式第 2 轮不出牌自动隐身。首次周期定位当轮不出牌可避开定位。全明则首轮行动点 +1。',
  },
  hound: { name: '猎犬', side: 'hunter', skill: '追击', desc: '第 3、6、9… 回合行动点 +1。' },
  dispatch: { name: '调度员', side: 'hunter', skill: '调线', desc: '偶数回合换乘少付 1 点，最低为 0。' },
  ace: { name: '王牌', side: 'hunter', skill: '稳健', desc: '最终骰面为 1 时行动点 +1。' },
  guard: { name: '铁卫', side: 'hunter', skill: '防护', desc: '开局自带护盾，抵消一次负面事件或干扰。' },
  radar: {
    name: '雷达',
    side: 'hunter',
    skill: '侦测',
    desc: '偶数回合精确探测半径或近距视野 +1 站，无法增强对隐身的探测。',
  },
}

export function roleIds(side: Side): string[] {
  return Object.keys(roles).filter((id) => roles[id].side === side)
}
