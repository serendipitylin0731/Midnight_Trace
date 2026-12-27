import { createAgents, takeTurn } from '../src/game/ai'
import { createGame } from '../src/game/engine'
import { draftLineup } from '../src/game/lineup'
import { roles } from '../src/game/roles'
import { skillChoices } from '../src/game/abilities'
import { daySeed } from '../src/game/random'
import type { BoardMap, Settings } from '../src/game/types'

export function experimentCrew(settings: Settings, role: string, index: number, seed: number) {
  const draft = draftLineup(settings, seed)
  const side = roles[role].side
  const count = side === 'runner' ? draft.runners : draft.hunters
  const list = side === 'runner' ? draft.runnerRoles! : draft.hunterRoles!
  const old = list.indexOf(role)
  const place = index % count
  const seat = side + (place + 1)
  // Force the selected role into a rotating seat. Preserve displaced players'
  // assigned active skills if the role already occupied a different active seat.
  if (old !== place) {
    ;[list[place], list[old]] = [list[old], list[place]]
    if (old < count) draft.abilities![side + (old + 1)] = draft.abilities![seat]
  }
  const slot = side === 'runner' ? place : draft.runners + place
  return {
    slot,
    variants: skillChoices(role).map((ability) => ({
      ...draft,
      abilities: { ...draft.abilities, [seat]: ability },
    })),
  }
}
export function emptyTrials(role: string) {
  return {
    role,
    n: 0,
    arms: skillChoices(role).map((ability) => ({ ability, wins: 0, activated: 0, uses: 0 })),
    split: Array<number>(16).fill(0),
  }
}
export type TrialRow = ReturnType<typeof emptyTrials>
export function runTrial(map: BoardMap, role: string, n: number, seed: number) {
  const row = emptyTrials(role)
  const offset = daySeed(map.id + '/' + role)
  for (let i = 0; i < n; i++) {
    const opening = (seed + offset + Math.imul(i, 0x9e3779b1)) >>> 0
    const { slot, variants } = experimentCrew(map.settings, role, i, opening)
    const wins = variants.map((settings, j) => {
      let s = createGame(map, settings, opening)
      const bots = createAgents(s)
      while (!s.winner) {
        const p = s.players[s.turn]
        s = takeTurn(s, bots[p.id]).next
      }
      const self = s.players[slot]
      const stats = row.arms[j]
      if (self.role !== role || self.ability !== stats.ability || s.winner === 'draw')
        throw Error('Unexpected trial configuration')
      stats.uses += self.stats.skills
      stats.activated += Number(self.stats.skills > 0)
      const win = Number(s.winner === self.side)
      stats.wins += win
      return win
    })
    for (let j = 0; j < 4; j++)
      for (let k = j + 1; k < 4; k++) row.split[j * 4 + k] += Number(wins[j] !== wins[k])
    row.n++
  }
  return row
}
export function mergeTrials(rows: TrialRow[]) {
  const all = emptyTrials(rows[0].role)
  for (const trial of rows) {
    if (trial.role !== all.role) throw Error('Mismatched role')
    all.n += trial.n
    trial.arms.forEach((source, i) => {
      const a = all.arms[i]
      a.wins += source.wins
      a.activated += source.activated
      a.uses += source.uses
    })
    trial.split.forEach((v, i) => (all.split[i] += v))
  }
  return all
}
export function difference(row: TrialRow, arm: number, reference: number) {
  const { n, arms, split } = row
  const delta = (arms[arm].wins - arms[reference].wins) / n
  const discordant = split[Math.min(arm, reference) * 4 + Math.max(arm, reference)]
  const margin = 1.96 * Math.sqrt(Math.max(0, (discordant / n - delta ** 2) / (n - 1)))
  return { delta, margin }
}
