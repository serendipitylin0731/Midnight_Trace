import { random } from './random'
import { organizations, roles, type Organization } from './roles'
import { receive } from './effects'
import type { CardId, GameState, Player } from './types'

// Organization draws are a small, public pool. The actual draw is private.
// Six options leave at least three free even with the largest possible hand.
export const packages: Record<Organization, CardId[]> = {
  rush: ['drift', 'mirror', 'shroud', 'express', 'double', 'tune'],
  chart: ['switchback', 'escalator', 'escapeHatch', 'erase', 'handoff', 'search'],
  luck: ['depot', 'mirror', 'reroll', 'ghost', 'search', 'collector'],
  care: ['anchor', 'parcel', 'relay', 'shelter', 'listen', 'scramble'],
  veil: ['counter', 'allclear', 'mask', 'ghost', 'silence', 'decoy'],
  chase: ['pounce', 'express', 'escalator', 'tune', 'audit', 'siren'],
  tower: ['trace', 'switchback', 'viaduct', 'wild', 'thermal', 'coil'],
  law: ['blackout', 'friction', 'seize', 'depot', 'cache', 'mirror'],
  wall: ['briefing', 'bubble', 'locker', 'audit', 'turbo', 'parcel'],
  wave: ['scope', 'flash', 'trace', 'net', 'thermal', 'cache'],
}
export function restock(s: GameState, p: Player) {
  if (s.round % 4 !== 3) return
  const org = roles[p.role].org
  const candidates = packages[org].filter((c) => !p.hand.includes(c))
  receive(s, p, { card: candidates[random(s, candidates.length)] })
  s.triggers.push(organizations[org].name + '补给')
}
