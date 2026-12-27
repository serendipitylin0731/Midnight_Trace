import type { Card, CardId } from './types'

export const cards: Record<CardId, Card> = {
  boost: { name: '加速卡', desc: '本次行动点 +2。', side: 'both' },
  cloak: {
    name: '隐身卡',
    desc: '至下次移动前，主动探测只能获知方向。其他模式屏蔽定位与扫描，相邻 1 站仍可见。',
    side: 'runner',
  },
  scan: { name: '扫描卡', desc: '全队看见未隐身的逃跑者，直到对方下次移动。', side: 'hunter' },
  transfer: { name: '换乘卡', desc: '本次从当前站换线免付换乘费。', side: 'both' },
  reroll: { name: '重掷卡', desc: '重掷一次，保留较高的骰面。', side: 'both' },
  jam: { name: '干扰卡', desc: '对手每人下次行动点 −1，每次行动至少有 1 点。', side: 'both' },
  shield: { name: '护盾卡', desc: '抵消一次负面事件或干扰，持续到触发。', side: 'both' },
  sprint: { name: '冲刺卡', desc: '本次行动点 +3，但到站后暴露位置至下次移动。', side: 'runner' },
}

export const events = [
  { id: 'express', name: '临时快车', desc: '下次行动点 +2。', bad: false },
  { id: 'green', name: '绿灯放行', desc: '下次行动点 +1。', bad: false },
  { id: 'vest', name: '应急物资', desc: '获得一次护盾。已有护盾则下次行动点 +1。', bad: false },
  { id: 'crowd', name: '客流高峰', desc: '下次行动点 −1。', bad: true },
  { id: 'delay', name: '列车晚点', desc: '下次行动点 −2。', bad: true },
  { id: 'alert', name: '站台广播', desc: '隐身失效，位置暴露至下次移动。已公开则下次行动点 −1。', bad: true },
] as const
