import type { Outcome, Player } from './types'
export function onBoard(p: Player) {
  return !p.captured && !p.escaped
}
export function score(s: { players: readonly Pick<Player, 'side' | 'escaped' | 'captured'>[] }) {
  const roster = s.players.filter((p) => p.side === 'runner')
  const total = roster.length
  const escaped = roster.filter((p) => p.escaped).length
  const caught = roster.filter((p) => p.captured).length
  const active = total - escaped - caught
  const majority = Math.floor(total / 2) + 1
  const winner: Outcome = 2 * escaped > total ? 'runner' : 2 * escaped < total ? 'hunter' : 'draw'
  const grade =
    escaped === total
      ? '全员撤离'
      : escaped === 0
        ? caught === total
          ? '全员抓获'
          : '全面封锁'
        : winner === 'draw'
          ? '势均力敌'
          : winner === 'runner'
            ? '多数突围'
            : '局部封锁'
  return {
    escaped,
    caught,
    active,
    total,
    majority,
    winner,
    grade,
    percent: Math.round((escaped / total) * 100),
  }
}
