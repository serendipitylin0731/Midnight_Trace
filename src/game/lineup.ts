import { shuffled, random } from './random'
import { roleIds } from './roles'
import { skillChoices } from './abilities'
import type { Settings } from './types'

// A separate stream keeps spawns, chances and rolls comparable across rosters.
export function draftLineup(settings: Settings, seed: number, fixed?: 'runner' | 'hunter'): Settings {
  const stream = { seed: (seed ^ 0x7632b741) >>> 0 }
  const out = { ...settings, abilities: { ...settings.abilities } }
  for (const side of ['runner', 'hunter'] as const) {
    if (side === fixed) continue
    const list = shuffled(stream, roleIds(side))
    out[side === 'runner' ? 'runnerRoles' : 'hunterRoles'] = list
    const count = side === 'runner' ? settings.runners : settings.hunters
    for (let i = 0; i < count; i++) {
      const skills = skillChoices(list[i])
      out.abilities[side + (i + 1)] = skills[random(stream, skills.length)]
    }
  }
  return out
}
