import type { GameState, Modifiers, Player } from '../game/types'
import { scanCost, scanBlock, price, turnSweep } from '../game/intel'
import { depositOnHold, travelRules } from '../game/planner'
import { lineName } from '../game/rail'
import { cards } from '../game/cards'
import { abilities } from '../game/abilities'
import { roles } from '../game/roles'
import { bulletin, meetingGoal } from '../game/operations'
import type { Alert } from './alerts'

// Count completed objectives, not teammates. A stamp and a contact can be
// earned on the same ride, in either order. Exits themselves are single-use.
export function personalRoute(s: GameState, p: Player) {
  if (p.side !== 'runner') return null
  const contacts = meetingGoal(s)
  const steps = [
    ...(s.map.mode === 'relay' ? [{ name: '验票', done: p.ticket }] : []),
    ...Array.from({ length: contacts }, (_, i) => ({
      name: contacts > 1 ? '联络 ' + (i + 1) : '联络',
      done: p.visits.length > i,
    })),
    { name: '撤离', done: p.escaped },
  ]
  return {
    steps,
    completed: steps.filter((step) => step.done).length,
    total: steps.length,
  }
}

const settlement: Record<NonNullable<Modifiers['after']>, string> = {
  grace: '未公开位置且在普通站结束时获得隐身。',
  junction: '乘车停在换乘站，下次行动点 +1。',
  cool: '乘车停在换乘站，主动技能提前 1 轮。',
  straight: '不换线且走满 3 站，下次行动点 +1。',
  loot: '停靠本站还可领取的机会站，下次行动点 +1。',
  distance: '走满 4 站，到站抽 1 张道具。',
  reserve: '剩余点数转入下次行动，最多 2 点。',
  refund: '完成换线后，下次行动点 +1。',
  relay: '走满 3 站，下一位在场队友下次行动点 +2。',
  collect: '沿途首个可领取的机会站可取 1 张道具，不含终点。',
}
const signed = (n: number) => (n > 0 ? '+' + n : '−' + -n)

// Compute from the same post-roll state as the ticket validator. The summary
// contains only the acting seat's modifiers and already public city notices.
export function actionFacts(s: GameState, id: string) {
  const p = s.players[s.turn]
  if (s.phase !== 'move' || p.id !== id) return null
  const rules = travelRules(s, p)
  const travel: string[] = []
  if (rules.direct) travel.push('只能直行，不能换线。')
  else {
    if (!p.line) travel.push('第一次选线免费。')
    if (rules.modifier) travel.push('普通通道基础修正 ' + signed(rules.modifier) + ' 点。')
    if (rules.discount) travel.push('每次换乘减 ' + rules.discount + ' 点，最低为 0。')
    if (rules.passes) travel.push('可免 ' + rules.passes + ' 次付费换乘。免费换线不消耗次数。')
  }
  if (rules.stride) travel.push('连续乘坐普通地铁或电车时，每第 ' + rules.stride + ' 站免费。')
  if (p.prepaid) travel.push('本站已预付 ' + p.prepaid + ' 点，起步换线可抵扣。沿原线离站会清空。')
  const deposit = depositOnHold(s, p, rules)
  if (deposit) travel.push('有通道比本次点数更贵。待命可预付 ' + deposit + ' 点，仅用于本站起步换线。')
  if (rules.connector) travel.push('步行和接驳每站只需 1 点。')
  if (rules.slow) travel.push(lineName(rules.slow, s.map) + ' 每段行程多花 1 点。')
  if (rules.express) travel.push(lineName(rules.express, s.map) + ' 每段行程减 1 点，最低为 1。')
  if (!travel.length) travel.push('按所在线路与站内通道计费，可在途中付费换乘。')

  const after = s.afters.map((key) => settlement[key])
  if (p.side === 'runner') {
    if (s.mods.expose) after.push('到站后位置公开，隐身失效。')
    else if (s.mods.cloak || (p.role === 'scout' && s.round === 2 && !s.usedCard))
      after.push('按当前选择，到站后进入隐身。')
  }
  const status: string[] = []
  if (p.side === 'hunter')
    status.push(
      '情报 ' +
        s.intel.energy +
        '/10 · ' +
        (turnSweep(s)
          ? '已扫描，扣除 ' + scanCost(s.map) + ' 行动点，余点可移动。'
          : scanBlock(s) ||
            '扫描需要 ' + scanCost(s.map) + ' 行动点和至少 ' + price(s, 'focus') + ' 点情报。'),
    )
  if (p.shield) status.push('已有护盾，可挡一次负面效果。')
  if (s.lost) status.push('本次已扣除 ' + s.lost + ' 点减速。')
  if (p.bonus) status.push('下次行动点 ' + signed(p.bonus) + '。')
  if (p.savedPass) status.push('下次有 ' + p.savedPass + ' 次免费换乘。')
  if (p.signal) status.push('下次探测增幅 +' + p.signal + '。')
  const active = s.ops.now
  return {
    role: roles[p.role].name,
    die: s.die,
    points: s.points,
    travel,
    after,
    status,
    triggers: s.triggers.slice(),
    card: s.usedCard,
    played: s.playedCards ?? (s.usedCard ? [s.usedCard] : []),
    skill: s.cast ? abilities[p.ability] : undefined,
    notice: active ? { id: active.id, ...bulletin(s, active) } : null,
  }
}

// Derive private acknowledgements from the result, including capped bonuses
// and dice that were rerolled but did not improve.
export function acknowledge(prev: GameState, next: GameState, id: string): Alert | null {
  const p = prev.players[prev.turn]
  if (p.id !== id || prev === next || next.phase !== 'move' || prev.turn !== next.turn) return null
  const card = next.playedCards !== prev.playedCards || next.usedCard !== prev.usedCard ? next.usedCard : null
  const cast = next.cast && !prev.cast
  if (!cast && !card) return null
  const name = card ? cards[card].name : abilities[p.ability].name
  const details: string[] = []
  if (prev.points !== next.points) details.push('行动点 ' + prev.points + ' → ' + next.points)
  else if (card === 'reroll') details.push('保留 ' + next.die + ' 点')
  const before = travelRules(prev, p)
  const after = travelRules(next, next.players[next.turn])
  if (after.direct && !before.direct) details.push('只能直行')
  else if (!after.direct && (after.passes ?? 0) > (before.passes ?? 0))
    details.push('免换乘 ×' + after.passes)
  else if (!after.direct && (after.discount ?? 0) > (before.discount ?? 0))
    details.push('每次换乘 −' + after.discount)
  if (!prev.mods.cloak && next.mods.cloak && !next.mods.expose) details.push('到站隐身')
  if (!prev.mods.expose && next.mods.expose) details.push('到站公开位置')
  if (!p.shield && next.players[prev.turn].shield) details.push('获得护盾')
  if ((next.mods.radar ?? 0) > (prev.mods.radar ?? 0)) details.push('扫描增幅 +' + next.mods.radar)
  if (next.intel.echoes.length > prev.intel.echoes.length) details.push('已投放假信号')
  if (next.players[prev.turn].filter && !p.filter) details.push('下次扫描生效')
  if (next.intel.energy > prev.intel.energy) details.push('情报 ' + next.intel.energy + '/10')
  if (!details.length) details.push(card ? '已使用' : '已发动')
  return {
    kind: card ? 'card' : 'skill',
    card: card ?? undefined,
    text: [name, ...details.slice(0, 2)].join(' · '),
  }
}
