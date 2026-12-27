import { random } from './random'
import { organizations, roles, type Organization } from './roles'
import { receive } from './effects'
import type { CardId, GameState, Player } from './types'

// Organization draws are a small, public pool. The actual draw is private.
// Six options leave at least three free even with the largest possible hand.
export const packages: Record<Organization, CardId[]> = {
  rush: ['drift', 'mirror', 'shroud', 'express', 'wallet', 'tune'],
  chart: ['switchback', 'escalator', 'escapeHatch', 'erase', 'wild', 'search'],
  luck: ['depot', 'mirror', 'reroll', 'rebel', 'search', 'collector'],
  care: ['anchor', 'parcel', 'relay', 'shelter', 'bubble', 'maps'],
  veil: ['counter', 'allclear', 'mask', 'hush', 'shroud', 'erase'],
  chase: ['pounce', 'express', 'escalator', 'tune', 'wallet', 'siren'],
  tower: ['trace', 'switchback', 'viaduct', 'wild', 'net', 'coil'],
  law: ['blackout', 'friction', 'seize', 'depot', 'rebel', 'mirror'],
  wall: ['briefing', 'bubble', 'locker', 'snare', 'turbo', 'parcel'],
  wave: ['scope', 'flash', 'trace', 'net', 'loud', 'briefing'],
}
export function restock(s: GameState, p: Player) {
  if (s.round % 4 !== 3) return
  const org = roles[p.role].org
  const candidates = packages[org].filter((c) => !p.hand.includes(c))
  receive(s, p, { card: candidates[random(s, candidates.length)] })
  s.triggers.push(organizations[org].name + '补给')
}
