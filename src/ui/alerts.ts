import type { CardId, GameState, Player } from '../game/types'
import { roles } from '../game/roles'

export type Alert = {
  kind: 'capture' | 'escape' | 'chance' | 'probe' | 'incident' | 'card' | 'skill'
  card?: CardId
  text: string
}
// Never animate private routes or the inventory of another seat. A public
// retirement takes priority over round announcements made in the same tick.
export function highlight(before: GameState, after: GameState, viewer: Player): Alert | null {
  const actor = before.players[before.turn]
  const recent = after.logs.slice(before.logs.length)
  const item =
    recent.find((l) => l.audience === 'both' && (l.type === 'escape' || l.type === 'capture')) ??
    recent.find((l) => actor.id === viewer.id && l.type === 'chance' && l.audience === viewer.side) ??
    recent.find((l) => l.type === 'incident' && l.audience === 'both')
  if (!item) return null
  let text = item.text
  for (const p of before.players) text = text.replaceAll(p.name, roles[p.role].name)
  if (item.type === 'incident') text = '第 ' + after.round + ' 轮 · ' + text.split(' · ')[0]
  return { kind: item.type as Alert['kind'], text }
}
