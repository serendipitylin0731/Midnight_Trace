import type { BoardMap, Settings } from './game/types'

type Profile = [runnerDie: number, hunterDie: number, radius: number, gates: number]
type Size = 2 | 3 | 4
type Patch = Pick<Settings, 'runners' | 'hunters' | 'runnerDie' | 'hunterDie' | 'radius' | 'gates'>

// The first tuple is used for two runners and three hunters, the second for
// four and six. Standard teams reuse the city's existing three-runner rules.
const profiles: Record<string, [Profile, Profile]> = {
  shanghai: [
    [3, 4, 4, 8],
    [4, 3, 4, 12],
  ],
  guangzhou: [
    [3, 4, 4, 7],
    [3, 2, 1, 15],
  ],
  beijing: [
    [3, 4, 2, 8],
    [4, 3, 3, 16],
  ],
  shenzhen: [
    [2, 3, 4, 10],
    [3, 3, 2, 14],
  ],
  chengdu: [
    [3, 4, 4, 10],
    [4, 3, 2, 14],
  ],
  chongqing: [
    [4, 3, 4, 7],
    [5, 3, 3, 12],
  ],
  hangzhou: [
    [3, 4, 4, 9],
    [3, 2, 4, 12],
  ],
  wuhan: [
    [3, 4, 1, 8],
    [5, 4, 4, 11],
  ],
  nanjing: [
    [3, 4, 4, 16],
    [5, 3, 3, 17],
  ],
  xian: [
    [3, 4, 3, 6],
    [5, 4, 4, 11],
  ],
  changsha: [
    [3, 5, 3, 6],
    [3, 2, 1, 11],
  ],
  zhengzhou: [
    [3, 5, 2, 6],
    [3, 3, 3, 13],
  ],
  suzhou: [
    [3, 3, 4, 7],
    [4, 2, 4, 11],
  ],
  tianjin: [
    [3, 4, 3, 6],
    [4, 3, 3, 11],
  ],
  qingdao: [
    [5, 3, 4, 6],
    [5, 5, 2, 11],
  ],
  ningbo: [
    [3, 4, 4, 9],
    [4, 2, 4, 13],
  ],
}

// Suggestions are evaluated before the first roll, just like a hand-picked
// lineup. The control buttons must preserve a player's own seat assignments.
type Roster = Pick<Settings, 'runnerRoles' | 'hunterRoles' | 'abilities'>
const suggestions: Record<string, Roster> = {
  'changsha-2': { runnerRoles: ['comet', 'bandage'], abilities: { runner2: 'assist' } },
  'wuhan-2': { abilities: { runner2: 'pace' } },
  'xian-2': { abilities: { runner1: 'assist', runner2: 'pace', runner3: 'pace' } },
  'tianjin-2': { abilities: { hunter2: 'pace' } },
  'shanghai-4': { abilities: { hunter1: 'pace', hunter4: 'pace' } },
}
const baseFields = ['runners', 'hunters', 'runnerDie', 'hunterDie', 'radius', 'gates'] as const
function odds(m: BoardMap, runners: Size): Patch {
  const row = profiles[m.id.split('-')[0]]
  if (m.mode !== 'full' || !row) throw Error('人数预设仅用于全网追逃')
  const { hunters, runnerDie, hunterDie, radius, gates } = m.settings
  if (runners === 3) return { runners, hunters, runnerDie, hunterDie, radius, gates }
  const [d, h, r, g] = row[runners === 2 ? 0 : 1]
  return {
    runners,
    hunters: runners === 2 ? 3 : 6,
    runnerDie: Math.max(d, Object.keys(m.stations).length >= 300 ? 4 : 3),
    hunterDie: h,
    radius: r,
    gates: g,
  }
}
function lineup(m: BoardMap, runners: Size): Roster {
  const key = m.id.split('-')[0] + '-' + runners
  const choice = suggestions[key]
  const list = (k: 'runnerRoles' | 'hunterRoles') => [
    ...new Set([...(choice?.[k] ?? []), ...(m.settings[k] ?? [])]),
  ]
  return {
    runnerRoles: list('runnerRoles'),
    hunterRoles: list('hunterRoles'),
    abilities: { ...(choice?.abilities ?? m.settings.abilities) },
  }
}
function sameCast(a: Roster, b: Roster) {
  const sa = a.abilities ?? {},
    sb = b.abilities ?? {}
  return (
    (['runnerRoles', 'hunterRoles'] as const).every(
      (k) => a[k]?.length === b[k]?.length && a[k]?.every((id, index) => b[k]?.[index] === id),
    ) &&
    Object.keys(sa).length === Object.keys(sb).length &&
    Object.keys(sa).every((k) => sa[k] === sb[k])
  )
}
export function teamSetup(m: BoardMap, runners: Size): Patch & Roster {
  return { ...odds(m, runners), ...lineup(m, runners) }
}

export function sizePresets(m: BoardMap, current: Settings) {
  if (m.mode !== 'full') return []
  const names = ['小队', '标准', '大队']
  const sizes = [2, 3, 4] as const
  const options = sizes.map((n) => teamSetup(m, n))
  const custom = !options.some((roster) => sameCast(roster, current))
  return options.map((selection, i) => {
    const patch = custom ? odds(m, sizes[i]) : selection
    const active = baseFields.every((k) => patch[k] === current[k])
    return { name: names[i], patch, active, custom }
  })
}

// Recommended counts are a lobby hint, not a win probability or a rule.
// Larger hunting parties have more turns and routes to cover, but they still
// share a single pool and a single scan cooldown.
export const runnerCounts = [2,3,4] as const
export const hunterCounts = [3,4,5,6,7] as const
export function matchup({runners,hunters}:Pick<Settings,'runners'|'hunters'>) {
  const min = runners+1
  const max = Math.min(7,runners*2)
  return {
    min,max, challenge:hunters>max, gates:runners+hunters+1,
    win:Math.floor(runners/2)+1,
    draw:runners%2===0?runners/2:0,
  }
}
// A manual size change should preserve the player's dice, classes, skills
// and map rules. Only raise the number of pursuers and exits when required.
export function resizeTeams(current:Settings,patch:Partial<Settings>) {
  const next={...current,...patch}
  next.hunters=Math.max(next.hunters,next.runners+1)
  next.gates=Math.max(next.gates,matchup(next).gates)
  return next
}
