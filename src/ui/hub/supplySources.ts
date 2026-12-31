import { boards, scaleOf } from '../../maps/catalog'
import {
  firstPrizeClaimed,
  lessons,
  prizeFor,
  repeatDrops,
  stageCost,
  stages,
  trainingPrize,
  unlocked,
  type Story,
} from './campaign'
import { bestMaps, fieldPayout } from './drops'
import { coinRange } from './coinRewards'
import { todayChips } from './heroes'
import { materialById, tierNames, branches, type Material } from './materials'
import { currencies, type SupplyId } from './store'

export type UpgradeItem = SupplyId | 'coins'
export function itemInfo(id: UpgradeItem) {
  if (id === 'coins') return { name: currencies.coins, detail: '升级、每日补给和外观兑换', color: '#ffcf70' }
  if (id === 'manuals') return { name: '训练手册', detail: '通用教材 · 全体特员升级使用', color: '#77ceff' }
  if (id === 'chips') return { name: '进阶芯片', detail: '通用组件 · 写入特员战术记录', color: '#d29aff' }
  const { name, type, tier } = materialById[id]
  return {
    name,
    detail:
      branches[type].label + ' · ' + tierNames[tier - 1] + ' 阶' + (tier > 1 ? ' · 可合成' : ' · 基础原料'),
    color: branches[type].color,
  }
}

// Index probabilities from the same tables used by settlement. Locked chapters
// expose only a stage number, never the briefing, character list or objectives.
const sources = [
  ...lessons.map((_, i) => ({
    code: '0-' + (i + 1),
    first: trainingPrize(i),
    coins: 0,
    stamina: 0,
    drops: [],
    claimed: (s: Story) => i < s.lesson,
    state: (s: Story) => (i < s.lesson ? '已通关' : i === s.lesson ? '可挑战' : '未解锁'),
  })),
  ...stages.map((stage) => ({
    code: stage.id,
    first: prizeFor(stage, true),
    coins: prizeFor(stage, false).coins,
    stamina: stageCost(stage),
    drops: repeatDrops(stage),
    claimed: (s: Story) => firstPrizeClaimed(s, stage.id),
    state: (s: Story) => (s.flags[stage.id] ? '已通关' : unlocked(s, stage) ? '可挑战' : '未解锁'),
  })),
]
export function storySources(id: UpgradeItem, story: Story) {
  const chances = sources.map(({ code, first, coins, drops, stamina, state, claimed }) => ({
    code,
    stamina,
    status: state(story),
    claimed: claimed(story),
    amount: id === 'manuals' || id === 'chips' || id === 'coins' ? first[id] : (first.stock[id] ?? 0),
    repeat: id === 'coins' ? coins : (drops.find((item) => item.id === id)?.chance ?? 0),
  }))
  const first = chances
    .filter((h) => h.amount && !h.claimed)
    .sort((a, b) => Number(a.status === '未解锁') - Number(b.status === '未解锁') || b.amount - a.amount)[0]
  const ranked = chances.filter((h) => h.repeat).sort((a, b) => b.repeat - a.repeat)
  const best = ranked.slice(0, 3)
  const available = ranked.find((h) => h.status === '已通关')
  if (available && !best.includes(available)) best[2] = available
  return { first, best }
}

export function fieldSources(id: UpgradeItem, games: number) {
  if (id === 'chips') {
    const { next } = todayChips(games)
    return {
      title: '实战 · 每日前两场',
      note: next ? '任意地图，下一场结算必得 ×' + next : '今日芯片已领完，次日重置。',
      rows: [],
    }
  }
  if (id === 'coins' || id === 'manuals') {
    const rows = boards.filter(({ board }) => scaleOf(board) === '大型').slice(0, 3)
    return {
      title: '实战 · 大型地图收益较高',
      note: '',
      rows: rows.map(({ board }) => {
        const low = fieldPayout(board, 'loss')[id]
        const high = fieldPayout(board, 'win')[id]
        return {
          title: board.title,
          value: id === 'coins' ? coinRange(low).min + '–' + coinRange(high).max : low + '–' + high,
        }
      }),
    }
  }
  const rows = bestMaps(id).map(({ title, chance }) => ({ title, value: chance + '%' }))
  return { title: '实战 · 每次抽取', note: rows.length ? '' : '实战不直接掉落，可在背包合成。', rows }
}
