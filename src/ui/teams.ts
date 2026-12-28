import { equipped, skillChoices } from '../game/abilities'
import { roleIds, roles } from '../game/roles'
import type { Settings, Side } from '../game/types'

export interface FormationCard {
  name: string
  side: Side
  members: { role: string; skill: string }[]
}

export const collectionLimit = 8
const leaderKey = (side: Side) => (side === 'runner' ? 'runnerRoles' : 'hunterRoles')
const size = (s: Settings, side: Side) => (side === 'runner' ? s.runners : s.hunters)
const rank = (side: Side, index: number) => side + (index + 1)
export function formationCard(s: Settings, side: Side, title: string): FormationCard {
  const order = s[leaderKey(side)] ?? roleIds(side)
  const members = order
    .slice(0, size(s, side))
    .map((role, i) => ({ role, skill: equipped(role, s.abilities?.[rank(side, i)]) }))
  const name = title.trim().slice(0, 16) || roles[order[0]].name + '的' + members.length + '人小队'
  return { name, side, members }
}
// Names can be edited. The lineup and its equipped skills identify a card.
export function cardKey(card: FormationCard) {
  return card.members.map((m) => m.role + '=' + m.skill).join('/')
}

export function readCards(raw: unknown, side: Side) {
  const result: FormationCard[] = []
  if (!Array.isArray(raw)) return result
  for (const item of raw) {
    if (
      !item ||
      item.side !== side ||
      typeof item.name !== 'string' ||
      !item.name.trim() ||
      item.name.length > 16 ||
      !Array.isArray(item.members)
    )
      continue
    const members: FormationCard['members'] = []
    if (
      item.members.length < (side === 'runner' ? 2 : 3) ||
      item.members.length > (side === 'runner' ? 4 : 7)
    )
      continue
    for (const m of item.members) {
      if (
        !m ||
        typeof m.role !== 'string' ||
        roles[m.role]?.side !== side ||
        !skillChoices(m.role).includes(m.skill) ||
        members.some((v) => v.role === m.role)
      )
        break
      members.push({ role: m.role, skill: m.skill })
    }
    if (members.length !== item.members.length) continue
    const card = { side, members, name: item.name }
    if (!result.some((a) => cardKey(card) === cardKey(a))) result.push(card)
    if (result.length === collectionLimit) break
  }
  return result
}

// Copy characters, never seat ownership or rules. Surplus saved members stay
// in reserve. If the team grows, keep the remaining original players in order.
export function stageFormation(s: Settings, card: FormationCard): Settings {
  const { side, members } = card
  const key = leaderKey(side)
  const order = s[key] ?? roleIds(side)
  const lineup = [...new Set([...members.map((m) => m.role), ...order, ...roleIds(side)])].slice(
    0,
    order.length,
  )
  const gear = new Map(order.map((role, i) => [role, equipped(role, s.abilities?.[rank(side, i)])]))
  for (const member of members) gear.set(member.role, member.skill)
  const abilities = { ...s.abilities }
  for (const [i, role] of lineup.entries()) {
    const skill = gear.get(role) ?? role
    if (skill === role) delete abilities[rank(side, i)]
    else abilities[rank(side, i)] = skill
  }
  return { ...s, [key]: lineup, abilities }
}
