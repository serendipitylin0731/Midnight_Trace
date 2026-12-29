import { roleIds, roles, type Organization } from './roles'
import { equipped, skillChoices, unlockLevels } from './abilities'
import type { Settings, Side } from './types'

// A profile is shared by the people taking turns on this device. Only this
// projection of the barracks is needed while creating a new match.
export interface Member {
  level: number
  copies: number
  ability: string
  bonds?: Organization[]
}
export type Roster = Partial<Record<string, Member>>
// Unlocks belong to the acting specialist. The next seat supplies only its
// organization, even if that seat is controlled by the computer.
export function hasBond(roster: Roster | undefined, role: string, partner: string) {
  const next = roles[partner]
  return (
    role !== partner &&
    roles[role]?.side === next?.side &&
    !!next &&
    roster?.[role]?.bonds?.includes(next.org) === true
  )
}
export const maxLevel = 5
export const pool = (side: Side, roster?: Roster) => roleIds(side).filter((id) => !roster || !!roster[id])
// Ownership is fixed across the dossier and draft. Stable ties preserve
// badge order in the former and organization order in the latter.
export function ownedFirst(roster: Roster, priority?: (id: string) => number) {
  return (a: string, b: string) =>
    Number(!!roster[b]) - Number(!!roster[a]) || (priority ? priority(b) - priority(a) : 0)
}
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

// The account is shared during pass-and-play. Reserve one distinct owned
// specialist per human on each side. Excess seats remain computer-controlled.
export function fitHumans(s: Settings, requested: readonly string[], owned: Roster) {
  const accepted: string[] = []
  for (const side of ['runner', 'hunter'] as const) {
    const count = side === 'runner' ? s.runners : s.hunters
    const capacity = pool(side, owned).length
    const ids = Array.from({ length: count }, (_, i) => side + (i + 1))
    accepted.push(...ids.filter((id) => requested.includes(id)).slice(0, capacity))
  }
  return accepted
}

// Preserve a human's explicit choice before filling empty or computer seats.
// Draft order is shared by all paths, including shuffle and saved formations.
export function allowedLineup(s: Settings, owned: Roster, humans: readonly string[]): Settings {
  if (fitHumans(s, humans, owned).length !== humans.length)
    throw new RangeError('真人席位数不能超过本阵营已拥有的特员数')
  const abilities: Record<string, string> = {}
  const result = { ...s, abilities }
  for (const side of ['runner', 'hunter'] as const) {
    const key = side === 'runner' ? 'runnerRoles' : 'hunterRoles'
    const count = side === 'runner' ? s.runners : s.hunters
    const original = s[key] ?? roleIds(side)
    const all = [...new Set([...original.filter((id) => roles[id]?.side === side), ...roleIds(side)])]
    const human = (i: number) => humans.includes(side + (i + 1))
    const lineup = Array<string>(count).fill('')
    for (const [i, id] of original.slice(0, count).entries()) {
      if (human(i) && owned[id] && roles[id]?.side === side && !lineup.includes(id)) lineup[i] = id
    }
    for (let i = 0; i < count; i++) {
      if (human(i) && !lineup[i]) lineup[i] = all.find((id) => owned[id] && !lineup.includes(id))!
    }
    for (let i = 0; i < count; i++) {
      if (human(i)) continue
      const id = original[i]
      lineup[i] =
        roles[id]?.side === side && !lineup.includes(id) ? id : all.find((id) => !lineup.includes(id))!
    }
    result[key] = [...lineup, ...all.filter((id) => !lineup.includes(id))]
    lineup.forEach((id, i) => {
      const prev = original.indexOf(id)
      const chosen = prev >= 0 && prev < count ? s.abilities?.[side + (prev + 1)] : undefined
      abilities[side + (i + 1)] =
        human(i) || owned[id] ? permittedSkill(owned, id, chosen) : equipped(id, chosen)
    })
  }
  return result
}
