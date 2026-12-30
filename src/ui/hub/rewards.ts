import { calendar } from './calendar'
import { organizations, roles } from '../../game/roles'
import { linkDetail, pairingByOrg } from '../../game/links'
import { contracts } from '../contracts'
import { firstPrizeClaimed, stageById, stageCost, stars, tutorialParts, lessonRecruit } from './campaign'
import { currencies, currencyUnit } from './store'
import { byId, kinds, storeCurrency } from './collection'
import { materials, materialById, recipeFor, stockEntries } from './materials'
import { groups, levelOf, quests, ready, type Action, type Profile, type Quest } from './progress'

export type RewardKind =
  'tickets' | 'coins' | 'material' | 'manuals' | 'chips' | 'xp' | 'hero' | 'item' | 'vouchers' | 'bond'
export interface RewardItem {
  kind: RewardKind
  name: string
  amount: number
  total?: number
  id?: string
  detail?: string
}
export interface Award {
  title: string
  source: string
  items: RewardItem[]
  details: string[]
  tasks?: Quest[]
}

// Derive receipts from a single committed transaction. The view never credits
// anything, and a new browser tab cannot replay a previously shown reward.
export function awardFor(before: Profile, next: Profile, action: Action): Award | undefined {
  if (before === next) return
  const items: RewardItem[] = []
  const details: string[] = []
  let title: string
  let source: string
  let tasks: Quest[] | undefined
  let hero: string | undefined
  switch (action.type) {
    case 'attend': {
      if (!next.signIns.includes(action.day) || before.signIns.includes(action.day)) return
      const { month, date } = calendar(action.day)
      title = '签到成功'
      source = month + ' 月 ' + date + ' 日　·　本月已签到 ' + next.signIns.length + ' 天'
      break
    }
    case 'refresh':
    case 'claim': {
      const rollover = action.type === 'refresh'
      tasks = groups.flatMap((g) => {
        if (rollover && (g === 'road' || before[g].key === next[g].key)) return []
        const claimed = g === 'road' ? next.road : next[g].claimed
        return quests(before, g).filter((q) => ready(q) && (rollover || claimed.includes(q.id)))
      })
      if (!tasks.length) return
      for (const id of next.items.owned) {
        if (before.items.owned.includes(id)) continue
        const cosmetic = byId[id]
        items.push({ kind: 'item', id, name: cosmetic.name, detail: kinds[cosmetic.kind], amount: 1 })
      }
      title = rollover
        ? '任务奖励补发'
        : tasks.every((q) => q.id.startsWith('road-'))
          ? '成就奖励'
          : '任务奖励'
      source = rollover
        ? '上期已完成的任务 · ' + tasks.length + ' 项'
        : tasks.length === 1
          ? tasks[0].name
          : '一键领取 · ' + tasks.length + ' 项任务'
      break
    }
    case 'autoStage': {
      const stage = stageById(action.id)
      if (!stage || next.staminaFullAt <= before.staminaFullAt) return
      title = '代理完成'
      source = `${stage.id}　${stage.title} × ${action.count}　·　消耗 ${stageCost(stage) * action.count} 体力`
      break
    }
    case 'lesson':
      if (action.replay) return
      if (before.story.lesson >= tutorialParts || next.story.lesson !== before.story.lesson + 1) return
      title = '实操首通奖励'
      source = '第零章 · 第 ' + next.story.lesson + ' 节'
      hero = lessonRecruit(action.part)
      break
    case 'settle': {
      const match = next.matches[0]
      if (!match || match.id !== action.match.runId || before.matches.some((m) => m.id === match.id)) return
      const report = match.challenge
      const stage = stageById(report?.id)
      title = report?.firstPrize ? '主线首通奖励' : '对局奖励'
      source = (stage ? stage.id + '　' + stage.title : action.match.s.map.title) + '　·　' + match.grade
      if (report?.firstPrize) details.push('单局三星 · 首通补给已领取')
      else if (report?.earned && !firstPrizeClaimed(next.story, report.id))
        details.push('本局 ' + stars(report.earned) + ' 星 · 单局三星可领取首通奖励')
      if (report?.added) details.push('主线新增 ' + stars(report.added) + ' 星')
      for (const id of match.tickets ?? []) {
        const ticket = contracts.find((t) => t.id === id)
        if (ticket) details.push('纪念票 · ' + ticket.name)
      }
      for (const badge of match.badges ?? []) details.push('护照荣誉 · ' + badge)
      break
    }
    case 'activateBond': {
      const { id, org } = action
      const bond = pairingByOrg(id, org)
      const unit = next.heroes.units[id]
      if (!bond || !unit?.bonds?.includes(org) || before.heroes.units[id]?.bonds?.includes(org)) return
      title = '搭档特性已激活'
      source = `消耗 ${roles[id].name}同名卡 ×1　·　剩余 ${unit.copies}`
      items.push({
        kind: 'bond',
        id,
        name: bond.name,
        amount: 1,
        detail: roles[id].name + ' × ' + organizations[org].name,
      })
      details.push('下一席属于' + organizations[org].name + '时生效。' + linkDetail(bond))
      break
    }
    case 'convertCopies': {
      const { id, quantity } = action
      if (next.heroes.vouchers <= before.heroes.vouchers) return
      title = '兑换券已到账'
      source = `消耗 ${roles[id].name}同名卡 ×${quantity}　·　剩余 ${next.heroes.units[id]!.copies}`
      break
    }
    case 'redeemHero': {
      const spent = before.heroes.vouchers - next.heroes.vouchers
      if (spent <= 0) return
      hero = action.id
      title = before.heroes.units[hero] ? '同名卡已到账' : '特员已入队'
      source = `消耗特员兑换券 ×${spent}　·　剩余 ${next.heroes.vouchers}`
      break
    }
    case 'dispatchSupply': {
      const { id, previous } = action
      if (before.heroes.units[id]?.copies !== previous || next.heroes.units[id]?.copies !== previous - 1)
        return
      title = '特员调货'
      source = `消耗 ${roles[id].name}同名卡 ×1　·　剩余 ${previous - 1}`
      break
    }
    case 'craft': {
      if (next.heroes === before.heroes) return
      const parts = stockEntries(recipeFor(action.id))
      title = '合成完成'
      source = '消耗 ' + parts.map(([id, n]) => materialById[id].name + ' ×' + action.quantity * n).join('、')
      break
    }
    case 'order': {
      if (next.heroes.coins >= before.heroes.coins) return
      title = '购买成功'
      source = `消耗 ${before.heroes.coins - next.heroes.coins} ${currencyUnit('coins')}　·　剩余 ${next.heroes.coins}`
      break
    }
    case 'swap': {
      const item = byId[action.id]
      if (!item || before.items.owned.includes(item.id) || !next.items.owned.includes(item.id)) return
      title = item.kind === 'star' ? '兑换成功' : '购买成功'
      const key = storeCurrency(item)
      source =
        '消耗 ' +
        (before.heroes[key] - next.heroes[key]) +
        ' ' +
        currencyUnit(key) +
        '　·　剩余 ' +
        next.heroes[key]
      items.push({ kind: 'item', name: item.name, id: item.id, amount: 1, detail: kinds[item.kind] })
      break
    }
    default:
      return
  }
  if (hero) {
    const was = before.heroes.units[hero]
    const unit = next.heroes.units[hero]
    const name = roles[hero].name
    if (!was && unit) {
      items.push({ kind: 'hero', name, id: hero, amount: 1, detail: roles[hero].rank + ' 级 · 新特员入队' })
    } else if (was && unit && unit.copies > was.copies) {
      items.push({
        kind: 'hero',
        name: name + '同名卡',
        id: hero,
        amount: unit.copies - was.copies,
        total: unit.copies,
      })
    }
  }
  function grant(kind: RewardKind, name: string, from: number, total: number) {
    if (total > from) items.push({ kind, name, amount: total - from, total })
  }
  grant('tickets', currencies.tickets, before.heroes.tickets, next.heroes.tickets)
  grant('vouchers', '特员兑换券', before.heroes.vouchers, next.heroes.vouchers)
  grant('coins', currencies.coins, before.heroes.coins, next.heroes.coins)
  grant('manuals', '训练手册', before.heroes.manuals, next.heroes.manuals)
  grant('chips', '进阶芯片', before.heroes.chips, next.heroes.chips)
  for (const { id, name } of materials) {
    const total = next.heroes.stock[id] ?? 0
    const amount = total - (before.heroes.stock[id] ?? 0)
    if (amount > 0) items.push({ kind: 'material', id, name, amount, total })
  }
  grant('xp', '生涯经验', before.xp, next.xp)
  const was = levelOf(before.xp)
  const now = levelOf(next.xp)
  if (now.level > was.level) details.push('生涯等级 Lv.' + was.level + ' → Lv.' + now.level)
  if (now.title !== was.title) details.push('新称号 · ' + now.title)
  return items.length ? { title, source, items, details, tasks } : undefined
}
