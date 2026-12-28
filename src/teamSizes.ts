import type { BoardMap, Settings } from './game/types'

export const runnerCounts = [2, 3, 4] as const
export const hunterCounts = [3, 4, 5, 6, 7] as const

// Every runner consumes one gate. Even after all but the last have left,
// there must be at least one more gate than there are pursuing players.
// Larger boards keep a second spare. Counts never rewrite a city's rules.
export function requiredGates(map: BoardMap, runners: number, hunters: number) {
  return runners + hunters + (map.compact ? 0 : 1)
}
export function allowedTeam(map: BoardMap, runners: number, hunters: number) {
  return (
    Number.isInteger(runners) &&
    Number.isInteger(hunters) &&
    runners >= 2 &&
    runners <= (map.compact ? 3 : 4) &&
    hunters > runners &&
    hunters <= (map.compact?.hunters ?? 7) &&
    requiredGates(map, runners, hunters) <= map.settings.gates
  )
}
export function teamOptions(map: BoardMap) {
  return runnerCounts.flatMap((runners) =>
    hunterCounts.flatMap((hunters) => (allowedTeam(map, runners, hunters) ? [{ runners, hunters }] : [])),
  )
}
// These suggestions are a lobby hint, not an estimate of win probability.
export function matchup(map: BoardMap, { runners, hunters }: Pick<Settings, 'runners' | 'hunters'>) {
  const min = runners + 1
  const choices = hunterCounts.filter((n) => allowedTeam(map, runners, n))
  const max = Math.min(choices.at(-1)!, runners * 2)
  return {
    min,
    max,
    choices,
    challenge: hunters > max,
    win: Math.floor(runners / 2) + 1,
    draw: runners % 2 === 0 ? runners / 2 : 0,
    suggested: Math.min(max, Math.max(min, runners === 2 ? 3 : runners === 4 ? 6 : map.settings.hunters)),
  }
}
export function resizeTeams(
  map: BoardMap,
  current: Settings,
  patch: Partial<Pick<Settings, 'runners' | 'hunters'>>,
) {
  const runners = patch.runners ?? current.runners
  const choices = hunterCounts.filter((n) => allowedTeam(map, runners, n))
  if (!choices.length) throw new RangeError(map.name + ' 不支持这一人数')
  const hunters = patch.hunters ?? Math.min(choices.at(-1)!, Math.max(choices[0], current.hunters))
  if (!allowedTeam(map, runners, hunters)) throw new RangeError(map.name + ' 的人数或出口不匹配')
  return { ...current, runners, hunters }
}
