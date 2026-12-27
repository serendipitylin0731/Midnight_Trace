import { baseLine, distance, isInterchange, network } from './rail'
import { onBoard } from './score'
import type { Effect, GameState, Player } from './types'

export function dieSize(s: GameState) {
  return s.players[s.turn].side === 'runner' ? s.settings.runnerDie : s.settings.hunterDie
}
export function lineCount(s: GameState, p: Player) {
  return new Set(
    network(s.map)
      .lines.get(p.station)
      ?.map((l) => baseLine(l.id)),
  ).size
}
export function nearAlly(s: GameState, p: Player, radius = 2) {
  return s.players.some(
    (q) =>
      q !== p &&
      q.id !== p.id &&
      onBoard(q) &&
      q.side === p.side &&
      distance(s.map, p.station, q.station) <= radius,
  )
}
export function byGate(s: GameState, p: Player) {
  return s.exits.some((n) => distance(s.map, p.station, n) <= 1)
}
// Only the final die affects these modifiers. They are recomputed on a
// reroll, independently from one-time grants and support at turn start.
export function diceTrait(s: GameState, p: Player, die = s.die): Effect {
  const r = s.round,
    odd = r % 2
  switch (p.role) {
    case 'swift':
      if (r % 3 === 0 && (die >= 2 || isInterchange(s.map, p.station))) return { points: 1 }
      break
    case 'guide':
      if (odd && die === 1 && !isInterchange(s.map, p.station)) return { points: 1 }
      break
    case 'lucky':
      if (!odd && die === 1) return { points: 1 }
      break
    case 'pilot':
      if (die === dieSize(s)) return { pass: 1 }
      break
    case 'compass':
      if (die <= 2 && p.previous?.changed) return { points: 1 }
      break
    case 'dealer':
      if (p.previous?.die === die) return { points: 1 }
      break
    case 'ace':
      if (die === 1) return { points: 1 }
      break
    case 'ram':
      if (die === 1 && p.previous?.changed) return { points: 2 }
      break
    case 'falcon':
      if (odd && die === dieSize(s)) return { points: 1 }
      break
    case 'engineer':
      if (die <= 2) return { discount: 1 }
      break
    case 'heart':
      if (die <= 2 && p.previous?.played) return { points: 1 }
      break
    case 'flame':
      if (die === 1 && nearAlly(s, p)) return { points: 1 }
      break
  }
  return {}
}
// Evaluated once when rolling. Each test only inspects public facts or the
// acting player's own resources. Nothing here tests a hidden opponent.
export function passive(s: GameState, p: Player): Effect | undefined {
  const r = s.round,
    odd = r % 2,
    last = p.previous,
    d = s.die
  switch (p.role) {
    case 'medic':
      if (p.shield && r % 4 === 0) return { points: 1 }
      break
    case 'comet':
      if ((r === 1 && d <= 2) || (r % 4 === 0 && last && last.stops >= 3)) return { points: 1 }
      break
    case 'skater':
      if (last && last.stops <= 1) return { points: 1 }
      break
    case 'kite':
      if (!odd && !isInterchange(s.map, p.station)) return { stride: 3 }
      break
    case 'ink':
      if (r === 2 && p.hand.length < 2) return { points: 1 }
      if (odd && p.hand.length < 2) return { discount: 1 }
      break
    case 'bridge':
      if (lineCount(s, p) >= 3) return { discount: 1, points: Number(!odd) }
      if (!odd && last?.changed) return { points: 1 }
      break
    case 'ferry':
      if (r % 3 === 2) return { pass: 1, connector: true }
      break
    case 'amber':
      if (r === 3 || p.hand.length === 3)
        return { draw: Number(r === 3), points: Number(p.hand.length === 3) }
      break
    case 'lark':
      if (last?.found) return { gift: { bonus: 1 } }
      break
    case 'mint':
      if (p.bonus < 0 || r === 3) return { clean: true, card: r === 3 ? 'reroll' : undefined }
      break
    case 'bandage':
      if (odd && !p.shield) return { shield: true }
      if (odd && d === 1) return { points: 1 }
      break
    case 'swallow':
      if (r === 1) return { gift: { card: 'transfer' } }
      if (r % 4 === 0) return { card: 'transfer', points: 1 }
      break
    case 'lamp':
      if (!p.rallied && s.players.some((q) => p.side === q.side && !onBoard(q)))
        return { shield: true, points: 2 }
      break
    case 'clock':
      if (r % 3 === 0) return { charge: 1, points: 1 }
      break
    case 'moon':
      if (!odd) return r % 4 ? { cloak: true } : { discount: 1 }
      break
    case 'rime':
      if (last && last.stops <= 1) return { cloak: true, points: 1 }
      break
    case 'crane':
      if (d === 1) return { charge: 1, cloak: true }
      break
    case 'tide':
      if (p.revealed) return { points: 1 }
      break
    case 'hound':
      if (r % 3 === 0) return { points: 1 }
      break
    case 'lynx':
      if (r % 3 === 2 && !isInterchange(s.map, p.station)) return { points: 1 }
      break
    case 'vanguard':
      if (r === 2) return { points: 1 }
      if (r % 4 === 0) return { pass: 1 }
      break
    case 'falcon':
      if (r % 4 === 0) return { radar: 1 }
      break
    case 'matrix':
      if (lineCount(s, p) >= 3) return { radar: 1, discount: 1 }
      break
    case 'helm':
      if (last && !last.changed && last.stops >= 3) return { pass: 1 }
      break
    case 'sleeper':
      if (r % 3 === 0) return { stride: 3 }
      break
    case 'judge':
      if (!odd && s.players.some((q) => q.captured)) return { points: 1 }
      break
    case 'fox':
      if (last?.found) return { draw: 1, radar: 1 }
      break
    case 'doctor':
      if (r % 3 === 0) return p.hand.length === 3 ? { charge: 1 } : { draw: 1 }
      break
    case 'bastion':
      if (r % 3 === 1) return { shield: true, pass: 1 }
      break
    case 'copper':
      if (r === 1 || r % 4 === 0) return { shield: r !== 1, gift: { shield: true } }
      break
    case 'flame':
      if (odd && !nearAlly(s, p)) return { radar: 1 }
      break
    case 'outpost':
      if (byGate(s, p)) return { radar: 3, points: 1 }
      break
    case 'infra':
      if (last?.scanned && !last.locked) return { radar: 1 }
      break
    case 'nova':
      if (new Set(s.clues.filter((c) => c.round === r).map((c) => c.hunterId)).size >= 2)
        return { discount: 1 }
      break
    case 'sonar':
      if (d === 1) return { radar: 2, gift: { signal: 1 } }
      break
    case 'lens':
      if (r === 1) return { radar: 1 }
      if (last?.locked) return { points: 1 }
      break
  }
}
