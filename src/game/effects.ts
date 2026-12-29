import { emitEcho, scanActionCost, turnSweep } from './intel'
import { random } from './random'
import { cards } from './cards'
import { diceTrait, dieSize } from './passives'
import { isInterchange } from './rail'
import { onBoard } from './score'
import type { CardId, Effect, GameLog, GameState, Parcel, Player, Side } from './types'

export function log(
  s: GameState,
  type: GameLog['type'],
  text: string,
  audience: Side | 'both' = 'both',
  side?: Side,
) {
  const entry: GameLog = { round: s.round, text, audience, type, ...(side ? { side } : {}) }
  s.logs.push(entry)
  return entry
}
export function absorb(s: GameState, p: Player, name: string) {
  if (!p.shield) return false
  p.shield = false
  if (p.role === 'guard') p.savedPass++
  log(s, 'card', p.name + ' 用护盾抵消了' + name, p.side, p.side)
  return true
}
// Turn order, not proximity, determines targets. Attacks and gifts never give a
// free location query. If no ally remains, a gift comes back to the sender.
export function following(s: GameState, side: Side) {
  for (let i = 1; i <= s.players.length; i++) {
    const q = s.players[(s.turn + i) % s.players.length]
    if (onBoard(q) && q.side === side) return q
  }
}
export function poolFor(p: Player) {
  return (Object.keys(cards) as CardId[]).filter(
    (id) => (cards[id].side === 'both' || cards[id].side === p.side) && !p.hand.includes(id),
  )
}
function giveCard(s: GameState, p: Player, id?: CardId) {
  if (p.hand.length >= 3) {
    p.bonus = Math.min(3, p.bonus + 1)
    log(s, 'card', p.name + ' 手牌已满，转为下次行动点 +1', p.side, p.side)
    return
  }
  if (!id) {
    const pool = poolFor(p)
    id = pool[random(s, pool.length)]
  }
  p.hand.push(id)
  log(s, 'card', p.name + ' 获得' + cards[id].name, p.side, p.side)
}
export function receive(s: GameState, p: Player, e: Parcel) {
  if (e.clean) {
    p.bonus = Math.max(0, p.bonus)
    if (p.id === s.players[s.turn].id && s.lost) {
      s.points += s.lost
      s.lost = 0
    }
  }
  if (e.shield) p.shield = true
  if (e.bonus) p.bonus = Math.min(3, Math.max(-3, p.bonus + e.bonus))
  if (e.charge) p.ready = Math.max(s.round, p.ready - e.charge)
  if (e.savePass) p.savedPass = Math.min(2, p.savedPass + e.savePass)
  if (e.signal) p.signal = Math.min(3, p.signal + e.signal)
  if (e.card) giveCard(s, p, e.card)
  if (e.draw) for (let n = 0; n < e.draw; n++) giveCard(s, p)
}
function interfere(s: GameState, q: Player, n: number, fatigue: number) {
  if (absorb(s, q, '干扰')) return
  if (n) receive(s, q, { bonus: -n })
  // Always delay the next available turn, including a skill already ready.
  if (fatigue) q.ready = Math.max(s.round + Number(s.players.indexOf(q) < s.turn), q.ready) + fatigue
  log(
    s,
    'card',
    q.name + ' 受到干扰，' + (n ? '下次行动点 −' + n : '技能延后 ' + fatigue + ' 轮'),
    q.side,
    q.side,
  )
}
function dice(s: GameState, p: Player, mode: NonNullable<Effect['dice']>) {
  const size = dieSize(s)
  const reroll = mode === 'best' ? random(s, size) + 1 : 0
  let d =
    mode === 'best'
      ? Math.max(reroll, s.die)
      : mode === 'max'
        ? size
        : mode === 'flip'
          ? size + 1 - s.die
          : Math.max(s.die, mode === 'two' ? 2 : 3)
  d = Math.min(size, d)
  s.points += d - s.die + (diceTrait(s, p, d).points ?? 0) - (diceTrait(s, p).points ?? 0)
  s.die = d
  log(
    s,
    'roll',
    p.name + (mode === 'best' ? ' 重掷得到 ' + reroll + '，保留 ' : ' 骰面调整至 ') + d + ' 点',
    p.side,
    p.side,
  )
}
export function applyEffect(s: GameState, p: Player, e: Effect) {
  if (e.echo === 'double') s.mods.double = true
  else if (e.echo) emitEcho(s, p, e.echo)
  if (e.noise) s.intel.noise = Math.min(2, s.intel.noise + e.noise)
  if (e.chargeIntel) s.intel.energy = Math.min(10, s.intel.energy + e.chargeIntel)
  if (e.scanFilter && !p.filter) p.filter = e.scanFilter
  if (e.listen) {
    const last = s.intel.reports.at(-1)
    if (last) {
      const { center, radius, line, kind, round } = last
      s.intel.intercepted = { center, radius, line, kind, round }
      log(s, 'card', '截获第 ' + round + ' 轮扫描中心 ' + center, 'runner', 'runner')
    } else log(s, 'card', '当前没有可截获的扫描记录', 'runner', 'runner')
  }
  if (e.rollChance) applyEffect(s, p, e.rollChance[random(s, 2)])
  if (e.payment === 'discard') {
    const id = p.hand.pop()
    if (id) log(s, 'card', p.name + ' 弃置' + cards[id].name, p.side, p.side)
  }
  if (e.payment === 'shield') p.shield = false
  if (e.dice) dice(s, p, e.dice)
  if (e.points) s.points += e.points
  const mods = s.mods
  if (e.direct) mods.pass = 0
  for (const key of ['pass', 'discount', 'radar'] as const) if (e[key]) mods[key] = (mods[key] ?? 0) + e[key]
  for (const key of ['direct', 'connector', 'cloak', 'expose'] as const) if (e[key]) mods[key] = true
  if (e.stride) mods.stride = Math.min(mods.stride ?? Infinity, e.stride)
  if (e.after) s.afters.push(e.after)
  receive(s, p, e)
  if (e.gift) receive(s, following(s, p.side) ?? p, e.gift)
  if (e.team) for (const q of s.players) if (q.side === p.side && onBoard(q)) receive(s, q, e.team)
  if (e.jam) for (const q of s.players) if (q.side !== p.side && onBoard(q)) interfere(s, q, e.jam, 0)
  if (e.delay || e.fatigue) {
    const target = following(s, p.side === 'hunter' ? 'runner' : 'hunter')
    if (target) interfere(s, target, e.delay ?? 0, e.fatigue ?? 0)
  }
  // Rerolls adjust the remaining balance by the die delta above. A boost
  // after scanning must respect the same per-turn cap as one used before.
  const limit = 12 - (turnSweep(s) ? scanActionCost : 0)
  s.points = Math.min(limit, Math.max(1, s.points))
}
export function arrival(s: GameState, p: Player, spent: number) {
  const m = p.previous!
  const hub = isInterchange(s.map, p.station)
  for (const trigger of s.afters) {
    switch (trigger) {
      case 'grace':
        if (!hub && !p.revealed) p.hidden = true
        break
      case 'junction':
        if (hub && m.stops) receive(s, p, { bonus: 1 })
        break
      case 'cool':
        if (hub && m.stops) receive(s, p, { charge: 1 })
        break
      case 'straight':
        if (!m.changed && m.stops >= 3) receive(s, p, { bonus: 1 })
        break
      case 'loot':
        if (m.found) receive(s, p, { bonus: 1 })
        break
      case 'distance':
        if (m.stops >= 4) receive(s, p, { draw: 1 })
        break
      case 'reserve':
        receive(s, p, { bonus: Math.min(2, s.points - spent) })
        break
      case 'refund':
        if (m.changed) receive(s, p, { bonus: 1 })
        break
      case 'relay':
        if (m.stops >= 3) receive(s, following(s, p.side) ?? p, { bonus: 2 })
        break
    }
  }
}
