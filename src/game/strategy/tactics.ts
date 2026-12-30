import { abilities, canCast } from '../abilities'
import { cards } from '../cards'
import { canUseCard, legalMoves } from '../engine'
import { devices } from '../devices'
import { scanCost } from '../intel'
import { isInterchange, sameLine } from '../rail'
import { onBoard } from '../score'
import type { CardId, Effect, GameState, Move, Parcel } from '../types'
import { escapeStrategy } from './escape'
import { pursuitPlan } from './pursuit'
import { branches, travelKey } from './forecast'
import type { RouteValue, SeatMemory } from './memory'

type Preference = (m: Move, chances: string[]) => number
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

export interface RouteChoice extends RouteValue {
  move: Move
}
export interface Option {
  steps: (CardId | null)[]
  points: number
  route: RouteChoice
  value: number
  chance: number
  uncertain: boolean
}
const compare = (a: Option, b: Option) =>
  Number(b.chance > 0.9999) - Number(a.chance > 0.9999) || b.value - a.value
const direct = (route: RouteChoice, points: number): Option => ({
  steps: [],
  points,
  route,
  value: route.decisive ? 200 : route.value,
  chance: Number(route.decisive),
  uncertain: false,
})
// The limit applies only to the internal search, never to a player's turn.
const horizon = 4
export function think(s: GameState, prefer: Preference = () => 0, memory?: SeatMemory) {
  const p = s.players[s.turn]
  const chase = p.side === 'hunter' ? pursuitPlan(s, memory) : null
  const strategy = chase ?? escapeStrategy(s, memory)
  const routes = new Map<string, Move[]>()
  const cache = new Map<string, RouteChoice[]>()
  function rank(t: GameState, depth: number) {
    const actor = t.players[t.turn]
    const key = travelKey(t)
    const variant = [
      key,
      actor.shield,
      actor.ready,
      actor.bonus,
      actor.savedPass,
      actor.hand.join(','),
      t.die,
      !!t.usedCard,
      t.cast,
      t.mods.expose,
      t.mods.cloak,
      t.afters.join(','),
      Math.min(2, depth),
    ].join('|')
    const known = cache.get(variant)
    if (known) return known
    let actions = routes.get(key)
    if (!actions) {
      actions = legalMoves(t)
      if (chase && chase.signals.local.size > 1) {
        const paths = new Set(actions.map((m) => m.path.join('/')))
        for (const at of [...chase.signals.local].slice(0, 3)) {
          if (!actions.some((m) => m.to === at)) continue
          for (const extra of legalMoves(t, at)) {
            const id = extra.path.join('/')
            if (!paths.has(id) && extra.path.filter((n) => chase.signals.local.has(n)).length > 1) {
              actions.push(extra)
              paths.add(id)
            }
          }
        }
      }
      routes.set(key, actions)
    }
    if (!actions.length) throw Error('请先掷骰，再选择路线')
    function assess(m: Move, extend = false): RouteChoice {
      const score = strategy.assess(t, m, extend)
      const bias = score.decisive ? 0 : prefer(m, t.chances) + routeBonus(t, m)
      return { ...score, value: score.value + bias, move: m }
    }
    const sorted = actions.map((m) => assess(m)).sort((a, b) => b.value - a.value)
    if (!chase && !sorted[0].decisive && s.round < s.settings.rounds) {
      const limit = depth === 0 ? 8 : depth === 1 ? 4 : 2
      const ceiling = sorted[0].value
      for (let i = 0; i < Math.min(limit, sorted.length); i++) {
        if (sorted[i].value < ceiling - 12) break
        sorted[i] = assess(sorted[i].move, true)
      }
      sorted.sort((a, b) => b.value - a.value)
    }
    cache.set(variant, sorted)
    return sorted
  }

  const moves = rank(s, 0)
  const plain = direct(moves[0], s.points)
  const checked = new Map<string, Option>()
  // Explore legal ordering, including a card unlocking a skill, a shield
  // paying for a second card, and multiple copies of one item. Branch only
  // on known probabilities. Replan after each actual effect or new draw.
  function options(t: GameState, depth: number, uncertain: boolean): Option[] {
    const a = t.players[t.turn]
    const choices: (CardId | null)[] = []
    if (canCast(t)) choices.push(null)
    for (const id of new Set(a.hand)) if (canUseCard(t, id)) choices.push(id)
    const out: Option[] = []
    for (const id of choices) {
      const effect = id ? cards[id].effect : abilities[a.ability].effect
      const variants = branches(t, effect, id)
      if (uncertain && variants.length > 1) continue
      let value = 0,
        chance = 0,
        likely: Option | undefined,
        most = 0
      for (const { view, weight } of variants) {
        const plan = best(view, depth + 1, uncertain || variants.length > 1)
        if (weight > most) {
          likely = plan
          most = weight
        }
        value += plan.value * weight
        chance += plan.chance * weight
      }
      if (!likely) continue
      // A deterministic finish dominates a wager. Save redundant resources.
      const cost = chance > 0.9999 ? -(id ? 0.28 : 0.22) : utility(t, effect, id)
      out.push({
        steps: [id, ...likely.steps],
        points: likely.points,
        route: likely.route,
        value: value + cost,
        chance,
        uncertain: variants.length > 1 || likely.uncertain,
      })
    }
    return out.sort(compare)
  }
  // Bounded, memoized action tree. Identical preparations reached in a
  // different order share one analysis, with hand order retained for costs.
  function best(t: GameState, depth: number, uncertain: boolean): Option {
    const a = t.players[t.turn]
    const key = [
      depth,
      uncertain,
      t.die,
      t.points,
      t.cast,
      t.lost,
      t.usedCard,
      a.hand.join(','),
      a.shield,
      a.filter,
      a.ready,
      a.bonus,
      a.savedPass,
      JSON.stringify(t.mods),
      t.afters.join(','),
      t.intel.energy,
    ].join('|')
    const previous = checked.get(key)
    if (previous) return previous
    const move = direct(rank(t, depth)[0], t.points)
    let choice = move
    if (!move.chance && depth < horizon && !(uncertain && depth >= 2) && checked.size < 72) {
      const prep = options(t, depth, uncertain)[0]
      if (prep && prep.value > move.value + 0.04) choice = prep
    }
    checked.set(key, choice)
    return choice
  }
  const preparations = plain.chance ? [] : options(s, 0, false)
  const first = preparations[0]
  const selected = first && first.value > plain.value + 0.04 ? first : plain
  const forced = selected.chance > 0.9999
  const active = selected.steps[0]
  const survey = chase?.options[0]
  const priority =
    survey &&
    !forced &&
    !selected.route.signal &&
    (p.filter || selected.value - plain.value < 1.8) &&
    survey.value > 0
  const filter = priority ? p.hand.find((id) => cards[id].effect.scanFilter && canUseCard(s, id)) : undefined
  const scan = priority && !filter ? survey.order : null
  const observation = {
    reports: chase ? s.intel.reports.length : undefined,
    tracks: chase?.signals.tracks,
    signals: chase
      ? [...new Set([...chase.signals.local, ...chase.signals.identified, ...chase.signals.leads])]
      : undefined,
    intent: moves[0].intent,
  }
  return {
    moves,
    preparations,
    selected,
    forced,
    observation,
    goal: chase?.goal,
    lost: chase?.signals.lost,
    surveys:
      forced ||
      (selected.route.signal && !moves.some((r) => r.signal && r.move.cost <= s.points - scanCost(s.map)))
        ? []
        : (chase?.options ?? []),
    move: moves[0].move,
    scan,
    skill: !priority && active === null,
    card: filter ?? (!priority && active ? active : null),
  }
}
