import { roleIds } from './roles'
import { skillChoices } from './abilities'
import type { Settings, Side } from './types'

// A profile is shared by the people taking turns on this device. Only this
// projection of the barracks is needed while creating a new match.
export interface Member {
  level: number
  copies: number
  ability: string
}
export type Roster = Partial<Record<string, Member>>
export const maxLevel = 5
export const pool = (side: Side, roster?: Roster) => roleIds(side).filter((id) => !roster || !!roster[id])
export function knownSkills(id: string, roster?: Roster) {
  return skillChoices(id).slice(0, roster ? (roster[id]?.level ?? 0) : maxLevel)
}
export function permittedSkill(roster: Roster, id: string, skill?: string) {
  const allowed = knownSkills(id, roster)
  const preferred = roster[id]?.ability
  if (skill && allowed.includes(skill)) return skill
  if (preferred && allowed.includes(preferred)) return preferred
  return id
}
// Preserve city order among eligible heroes and keep skills attached to the
// hero who originally held them. Missing seats use the starter reserve.
// Match rules, map RNG and human seat ownership are never changed.
export function allowedLineup(s: Settings, roster: Roster): Settings {
  const abilities: Record<string, string> = {}
  const result = { ...s, abilities }
  for (const side of ['runner', 'hunter'] as const) {
    const key = side === 'runner' ? 'runnerRoles' : 'hunterRoles'
    const count = side === 'runner' ? s.runners : s.hunters
    const available = pool(side, roster)
    const original = s[key] ?? roleIds(side)
    const lineup = [...new Set([...original.filter((id) => available.includes(id)), ...available])]
    if (lineup.length < count) throw Error('初始英雄不足以填满队伍')
    // Keep the normal reserve list for the referee and saved games.
    result[key] = [...lineup, ...roleIds(side).filter((id) => !lineup.includes(id))]
    lineup.slice(0, count).forEach((id, i) => {
      const prev = original.indexOf(id)
      const chosen = prev >= 0 && prev < count ? s.abilities?.[side + (prev + 1)] : undefined
      abilities[side + (i + 1)] = permittedSkill(roster, id, chosen)
    })
  }
  return result
}
