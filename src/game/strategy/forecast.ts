import { abilities } from '../abilities'
import { applyEffect, following } from '../effects'
import { pairing, linkActive } from '../links'
import { condition } from '../operations'
import { diceTrait, dieSize, passive } from '../passives'
import { publicFares, travelRules } from '../planner'
import type { CardId, Effect, GameState, Player } from '../types'

// Only deterministic effects on the acting seat belong in a preview. In
// particular never call the RNG to find a future card, a reroll or an event.
function applyKnown(t: GameState, a: Player, e: Effect, face?: number) {
  if (e.dice === 'best' && face !== undefined) {
    const old = t.die
    t.die = Math.max(old, face)
    t.points += t.die - old + (diceTrait(t, a).points ?? 0) - (diceTrait(t, a, old).points ?? 0)
  }
  applyEffect(t, a, {
    ...e,
    dice: e.dice === 'best' ? undefined : e.dice,
    rollChance: undefined,
    echo: undefined,
    draw: 0,
    gift: undefined,
    team: undefined,
    delay: 0,
    jam: 0,
    fatigue: 0,
    listen: false,
  })
  if (e.team) applyKnown(t, a, e.team)
  if (e.gift && following(t, a.side) === a) applyKnown(t, a, e.gift)
}

function copyActor(s: GameState) {
  const p = s.players[s.turn]
  const t: GameState = {
    ...s,
    players: s.players.slice(),
    logs: [],
    mods: { ...s.mods },
    intel: { ...s.intel },
    afters: s.afters.slice(),
  }
  t.players[t.turn] = { ...p, hand: p.hand.slice() }
  return t
}
export function preview(s: GameState, e: Effect, id: CardId | null, face?: number) {
  const t = copyActor(s)
  const a = t.players[t.turn]
  if (id) {
    a.hand.splice(a.hand.indexOf(id), 1)
    t.usedCard = id
    t.playedCards = [...(s.playedCards ?? []), id]
  } else {
    t.cast = true
    a.ready = s.round + abilities[a.ability].cooldown
  }
  applyKnown(t, a, e, face)
  return t
}

// Enumerate all outcomes, collapsing equal results. The engine alone makes
// the real draw. A lucky branch is never advertised as a forced play.
export function branches(s: GameState, e: Effect, id: CardId | null) {
  if (e.rollChance) return e.rollChance.map((v) => ({ view: preview(s, v, id), weight: 0.5 }))
  if (e.dice !== 'best') return [{ view: preview(s, e, id), weight: 1 }]
  const n = dieSize(s)
  return Array.from({ length: n - s.die + 1 }, (_, i) => ({
    view: preview(s, e, id, i + s.die),
    weight: (i === 0 ? s.die : 1) / n,
  }))
}

// The caller sets the hypothetical position, public incident and round.
// The projections use private passives/bonds only for our own future turn.
export function forecastRoll(s: GameState, face: number) {
  const t = copyActor(s),
    p = t.players[t.turn]
  t.die = face
  t.phase = 'move'
  t.cast = false
  t.playedCards = undefined
  t.usedCard = null
  t.afters = []
  const trait = passive(t, p)
  const step = face + (diceTrait(t, p).points ?? 0)
  t.mods = { pass: p.savedPass, radar: p.signal }
  t.points = Math.max(1, Math.min(12, step + p.bonus))
  t.lost = Math.max(0, step - t.points)
  p.bonus = p.savedPass = p.signal = 0
  if (trait) applyKnown(t, p, trait)
  const bond = p.bondUnlocked && pairing(p.role, p.partner)
  if (bond && linkActive(bond, t.round)) applyKnown(t, p, bond.effect)
  const weather = condition(t, p)
  if (weather) applyKnown(t, p, weather)
  return t
}

export function travelKey(t: GameState) {
  const r = travelRules(t, t.players[t.turn])
  return [
    t.points,
    r.modifier,
    r.prepaid,
    r.discount,
    r.passes,
    r.stride,
    r.direct,
    r.connector,
    r.slow,
    r.express,
    t.afters.includes('reserve'),
  ].join('|')
}

export interface Reach {
  chance: number
  fare: number
}
// Reach if the hunter uses the public timetable, without assuming anything
// about the contents of a particular opponent's hand or skill cooldown.
export function publicReach(s: GameState, turn: number) {
  const actor = s.players[turn]
  const reach = new Map<string, Reach>()
  const n = s.settings.hunterDie
  const base = { ...s, turn }
  for (let d = 1; d <= n; d++) {
    const t = forecastRoll(base, d)
    const travel = travelRules(t, t.players[turn])
    const fares = publicFares(s.map, actor.station, actor.line, travel.modifier, t.points + 3, travel)
    for (const [at, fare] of fares) {
      const prev = reach.get(at) ?? { chance: 0, fare: Infinity }
      // A small skill allowance, identical at the same deficit for every seat.
      const need = Math.max(0, fare - t.points)
      prev.chance += [1, 0.24, 0.09, 0.02][need] / n
      prev.fare = Math.min(prev.fare, fare)
      reach.set(at, prev)
    }
  }
  return reach
}
