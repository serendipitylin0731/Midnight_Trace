import { abilities, canCast } from '../abilities'
import { cards } from '../cards'
import { applyEffect } from '../effects'
import { canUseCard, legalMoves } from '../engine'
import { devices } from '../devices'
import { diceTrait, dieSize } from '../passives'
import { isInterchange, sameLine } from '../rail'
import { onBoard } from '../score'
import type { CardId, Effect, GameState, Move, Parcel } from '../types'
import { escapePlan } from './escape'
import { pursuitPlan } from './pursuit'

type Preference = (m: Move, chances: string[]) => number
const preview = (s: GameState, e: Effect, id: CardId | null, face = s.die) => {
  const p = s.players[s.turn]
  const actor = { ...p, hand: p.hand.slice() }
  const t: GameState = {
    ...s,
    players: s.players.slice(),
    logs: [],
    mods: { ...s.mods },
    intel: { ...s.intel },
    afters: s.afters.slice(),
  }
  t.players[s.turn] = actor
  if (id) {
    actor.hand.splice(actor.hand.indexOf(id), 1)
    t.usedCard = id
  } else {
    t.cast = true
    actor.ready = t.round + abilities[p.ability].cooldown
  }
  // Enumerate die faces explicitly. No seed, hidden inventory or future
  // draw participates in the estimate. Team effects are valued separately.
  if (e.dice === 'best') {
    t.die = Math.max(s.die, face)
    t.points += t.die - s.die + (diceTrait(t, actor).points ?? 0) - (diceTrait(s, p).points ?? 0)
  }
  applyEffect(t, actor, {
    ...e,
    dice: e.dice === 'best' ? undefined : e.dice,
    rollChance: undefined,
    echo: undefined,
    draw: 0,
    card: undefined,
    gift: undefined,
    team: undefined,
    delay: 0,
    jam: 0,
    fatigue: 0,
    listen: false,
  })
  return t
}
function expectation(s: GameState, e: Effect, id: CardId | null, assess: (view: GameState) => number) {
  if (e.rollChance)
    return 0.5 * (assess(preview(s, e.rollChance[0], id)) + assess(preview(s, e.rollChance[1], id)))
  if (e.dice !== 'best') return assess(preview(s, e, id))
  const n = dieSize(s)
  let value = 0
  for (let face = s.die; face <= n; face++)
    value += assess(preview(s, e, id, face)) * (face === s.die ? s.die : 1)
  return value / n
}
function utility(s: GameState, e: Effect, id: CardId | null) {
  const p = s.players[s.turn],
    rounds = s.settings.rounds - s.round
  const allies = s.players.filter((q) => q.side === p.side && onBoard(q)).length
  const others = s.players.filter((q) => q.side !== p.side && onBoard(q)).length
  const value = (v: Parcel) =>
    (v.bonus ?? 0) * 0.83 +
    (v.shield ? 0.33 : 0) +
    (v.savePass ?? 0) * 0.56 +
    (v.draw ?? 0) * 0.7 +
    (v.card ? 0.76 : 0) +
    (v.charge ?? 0) * 0.36 +
    (v.signal ?? 0) * 0.13
  const support = (e.gift ? value(e.gift) * 0.82 : 0) + (e.team ? value(e.team) * allies * 0.68 : 0)
  const control = (e.jam ?? 0) * others * 0.7 + (e.delay ?? 0) * 0.79 + (e.fatigue ?? 0) * 0.39
  const aid = e.shield && p.shield ? { ...e, shield: false } : e
  const future =
    value(aid) +
    (e.echo ? 0.74 : 0) +
    (e.noise ?? 0) * 0.44 +
    (e.listen ? 0.48 : 0) +
    (e.chargeIntel ?? 0) * 0.48 +
    (e.scanFilter ? 0.54 : 0) +
    (e.radar ?? 0) * 0.12 +
    (e.device ? (isInterchange(s.map, p.station) ? 0.86 : 0.31) : 0)
  const cooldown = id ? (p.hand.length === 3 ? 0.21 : 0.52) : 0.12 + 0.055 * abilities[p.ability].cooldown
  const payment = e.payment === 'discard' ? 0.65 : e.payment === 'shield' ? 0.23 : 0
  const saving = cooldown * (rounds > 0 ? 1 : 0.08)
  return Math.max(-3, (rounds ? future : 0) + support + control - saving - payment)
}

function routeBonus(s: GameState, m: Move) {
  const p = s.players[s.turn],
    hub = isInterchange(s.map, m.to)
  const changed = m.legs.length > 1 || !!(p.line && m.line && !sameLine(p.line, m.line))
  let value = 0
  for (const after of s.afters) {
    if (after === 'reserve') value += Math.min(2, s.points - m.cost) * 0.62
    if (after === 'junction' && m.path.length && hub) value += 0.76
    if (after === 'cool' && m.path.length && hub && p.ready > s.round + 1) value += 0.44
    if (after === 'refund' && changed) value += 0.76
    if (after === 'relay' && m.path.length >= 3) value += 0.93
    if (after === 'straight' && m.path.length >= 3 && !changed) value += 0.75
    if (after === 'loot' && s.chances.includes(m.to)) value += 0.8
    if (after === 'distance' && m.path.length >= 4) value += 0.64
    if (after === 'collect' && m.path.slice(0, -1).some((at) => s.chances.includes(at))) value += 0.86
  }
  for (const d of s.devices)
    if (m.path.includes(d.station)) {
      if (devices[d.kind].good && d.side === p.side) value += 0.58
      if (!devices[d.kind].good && d.side !== p.side && !p.shield) value -= 1.14
    }
  if (m.path.length && s.chances.includes(m.to)) {
    const site = s.sites[m.to]
    value += site === 'event' ? 0.16 : site === 'market' || site === 'choice' ? 0.87 : 0.56
  }
  return value
}

// One independent analysis per active seat and immutable decision state.
// All candidates share the rail fields. Only the active seat's *legal*
// skill/card combinations change the one-turn action set.
export function think(s: GameState, prefer: Preference) {
  const p = s.players[s.turn]
  const chase = p.side === 'hunter' ? pursuitPlan(s) : null
  const score = chase?.score ?? escapePlan(s)
  const routes = new Map<string, Move[]>()
  function best(t: GameState) {
    const a = t.mods
    const key = [
      t.die,
      t.points,
      a.pass,
      a.discount,
      a.stride,
      a.direct,
      a.connector,
      t.afters.includes('reserve'),
    ].join('/')
    let actions = routes.get(key)
    if (!actions) {
      actions = legalMoves(t)
      routes.set(key, actions)
    }
    if (!actions.length) throw Error('请先掷骰，再选择路线')
    let move = actions[0],
      value = -Infinity
    for (const m of actions) {
      const v = score(t, m) + prefer(m, t.chances) + routeBonus(t, m)
      if (v > value) {
        value = v
        move = m
      }
    }
    return { value, move }
  }
  const base = best(s)
  if (base.value >= 400) return { move: base.move, card: null, skill: false, scan: null }
  const skill = abilities[p.ability]
  function afterCard(t: GameState, existing = best(t)) {
    let value = existing.value,
      card: CardId | null = null
    if (t.usedCard || value >= 400) return { value, card }
    for (const id of new Set(t.players[t.turn].hand)) {
      if (!canUseCard(t, id)) continue
      const e = cards[id].effect
      const option = expectation(t, e, id, (u) => {
        const raw = best(u).value
        if (!e.charge || u.cast || !canCast(u) || raw >= 400) return raw
        return Math.max(
          raw,
          expectation(u, skill.effect, null, (v) => best(v).value) + utility(u, skill.effect, null),
        )
      })
      const result = option >= 400 ? option - 0.22 : option + utility(t, e, id)
      if (result > value + 0.04) {
        card = id
        value = result
      }
    }
    return { value, card }
  }
  const single = afterCard(s, base)
  let joint = -Infinity
  if (canCast(s)) {
    joint = expectation(s, skill.effect, null, (t) => afterCard(t).value)
    joint += joint >= 400 ? -0.12 : utility(s, skill.effect, null)
  }
  // Save intel when movement can intercept or gives substantially better
  // coverage. A sensor card may accompany a paid scan, never a movement card.
  const sensor = s.usedCard && cards[s.usedCard].effect.scanFilter
  const scan =
    chase && (sensor || (!s.usedCard && !s.cast && Math.max(single.value, joint) - base.value < 1.65))
      ? chase.scan()
      : null
  if (scan) {
    const filter = p.hand.find((id) => cards[id].effect.scanFilter && canUseCard(s, id))
    return { move: base.move, card: filter ?? null, skill: false, scan }
  }
  return { move: base.move, card: single.card, skill: joint > single.value + 0.04, scan: null }
}
