import type { Card, CardId } from './types'

export const cards: Record<CardId, Card> = {
  boost: { effect: { points: 2 }, name: '加速卡', desc: '本次行动点 +2。', side: 'both' },
  cloak: {
    effect: { cloak: true },
    name: '隐身卡',
    desc: '至下次行动结束，主动探测只返回方位。',
    side: 'runner',
  },
  transfer: {
    effect: {},
    name: '换乘卡',
    desc: '本次行动首次需要付费的换乘免费，包括途中换线。',
    side: 'both',
  },
  reroll: { effect: { dice: 'best' }, name: '重掷卡', desc: '重掷一次，保留较高的骰面。', side: 'both' },
  jam: {
    effect: { jam: 1 },
    name: '干扰卡',
    desc: '对手每人下次行动点 −1，每次行动至少有 1 点。',
    side: 'both',
  },
  shield: {
    effect: { shield: true },
    name: '护盾卡',
    desc: '抵消一次负面事件或干扰，持续到触发。',
    side: 'both',
  },
  sprint: {
    effect: { points: 3, expose: true },
    name: '冲刺卡',
    desc: '本次行动点 +3，但到站后暴露位置至下次移动。',
    side: 'runner',
  },
}

export const events = [
  { id: 'express', name: '临时快车', desc: '下次行动点 +2。', bad: false },
  { id: 'green', name: '绿灯放行', desc: '下次行动点 +1。', bad: false },
  { id: 'vest', name: '应急物资', desc: '获得一次护盾。已有护盾则下次行动点 +1。', bad: false },
  { id: 'crowd', name: '客流高峰', desc: '下次行动点 −1。', bad: true },
  { id: 'delay', name: '列车晚点', desc: '下次行动点 −2。', bad: true },
  { id: 'alert', name: '站台广播', desc: '隐身失效，位置暴露至下次移动。已公开则下次行动点 −1。', bad: true },
] as const
