import { shuffled, random } from './random'
import { roleIds } from './roles'
import { knownSkills, allowedLineup, pool, type Roster } from './availability'
import type { Settings } from './types'

// A separate stream keeps spawns, chances and rolls comparable across rosters.
export function draftLineup(
  settings: Settings,
  seed: number,
  fixed?: 'runner' | 'hunter',
  roster?: Roster,
  humans: readonly string[] = [],
): Settings {
  const stream = { seed: (seed ^ 0x7632b741) >>> 0 }
  const out = { ...settings, abilities: { ...settings.abilities } }
  for (const side of ['runner', 'hunter'] as const) {
    if (side === fixed) continue
    const list = shuffled(stream, pool(side, roster))
    if (roster)
      list.push(
        ...shuffled(
          stream,
          roleIds(side).filter((id) => !list.includes(id)),
        ),
      )
    out[side === 'runner' ? 'runnerRoles' : 'hunterRoles'] = list
    const count = side === 'runner' ? settings.runners : settings.hunters
    for (let i = 0; i < count; i++) {
      const skills = knownSkills(list[i], roster?.[list[i]] ? roster : undefined)
      out.abilities[side + (i + 1)] = skills[random(stream, skills.length)]
    }
  }
  return roster ? allowedLineup(out, roster, humans) : out
}

// In the formation editor humans own seats. A character's equipped ability
// moves with the character, while action and control order stay with the seat.
export function switchSeats(settings: Settings, side: 'runner' | 'hunter', a: number, b: number): Settings {
  const count = side === 'runner' ? settings.runners : settings.hunters
  if (a === b || ![a, b].every((k) => Number.isInteger(k) && k >= 0 && k < count)) return settings
  const key = side === 'runner' ? 'runnerRoles' : 'hunterRoles'
  const list = [...(settings[key] ?? roleIds(side))]
  const left = side + (a + 1),
    right = side + (b + 1)
  const abilities = { ...settings.abilities }
  const x = abilities[left],
    y = abilities[right]
  if (x) abilities[right] = x
  else delete abilities[right]
  if (y) abilities[left] = y
  else delete abilities[left]
  ;[list[a], list[b]] = [list[b], list[a]]
  return { ...settings, [key]: list, abilities }
}
