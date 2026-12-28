import { roleIds, roles } from './roles'
import { skillChoices, unlockLevels } from './abilities'
import type { Settings, Side } from './types'

// A profile is shared by the people taking turns on this device. Only this
// projection of the barracks is needed while creating a new match.
export interface Member {
  level: number
  copies: number
  ability: string
  loan?: boolean
}
export type Roster = Partial<Record<string, Member>>
export const maxLevel = 5
export const pool = (side: Side, roster?: Roster) => roleIds(side).filter((id) => !roster || !!roster[id])
export function knownSkills(id: string, roster?: Roster) {
  const levels = unlockLevels(id)
  return skillChoices(id).filter((_, i) => levels[i] <= (roster ? (roster[id]?.level ?? 0) : maxLevel))
}
export function permittedSkill(roster: Roster, id: string, skill?: string) {
  const allowed = knownSkills(id, roster)
  const preferred = roster[id]?.ability
  if (skill && allowed.includes(skill)) return skill
  if (preferred && allowed.includes(preferred)) return preferred
  return id
}
// Local co-op shares one collection. Each missing slot may use one basic
// loaner. Those units exist only during deployment and never enter the profile.
export function matchRoster(s: Settings, roster: Roster) {
  const units = { ...roster }
  for (const side of ['runner', 'hunter'] as const) {
    const count = side === 'runner' ? s.runners : s.hunters
    let missing = count - pool(side, units).length
    for (const id of roleIds(side))
      if (missing > 0 && !units[id] && roles[id].rank === 'B') {
        units[id] = { level: 1, copies: 0, ability: id, loan: true }
        missing--
      }
  }
  return units
}
// Preserve city order among eligible heroes and keep skills attached to the
// hero who originally held them. Missing seats use the starter reserve.
// Match rules, map RNG and human seat ownership are never changed.
export function allowedLineup(s: Settings, owned: Roster): Settings {
  const roster = matchRoster(s, owned)
  const abilities: Record<string, string> = {}
  const result = { ...s, abilities }
  for (const side of ['runner', 'hunter'] as const) {
    const key = side === 'runner' ? 'runnerRoles' : 'hunterRoles'
    const count = side === 'runner' ? s.runners : s.hunters
    const available = pool(side, roster)
    const original = s[key] ?? roleIds(side)
    const lineup = [...new Set([...original.filter((id) => available.includes(id)), ...available])]
    if (lineup.length < count) throw Error('初始特员不足以填满队伍')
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
