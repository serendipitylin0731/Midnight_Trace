import { cityBoard } from '../maps/catalog'
import { createGame, legalMoves, move, probe, useCard } from '../game/engine'
import { evidence } from '../game/evidence'
import { score } from '../game/score'

// A disposable exercise, never a clone of a player's live match. Setting
// stations and the initial die avoids randomness. Everything the player tests
// below (a pass, a journey, three probes and scoring) goes through game rules.
export function practiceBoard() {
  const map = cityBoard('shanghai', 'full')
  const game = createGame(
    map,
    {
      ...map.settings,
      hunters: 3,
      chances: 0,
      runners: 2,
      runnerRoles: ['swift', 'guide'],
      hunterRoles: ['hound', 'dispatch', 'ace'],
      radius: 2,
      interval: 0,
    },
    72103,
  )
  const stops = ['人民广场', '徐家汇', '静安寺', '世纪大道', '老西门']
  for (const [i, p] of game.players.entries()) p.station = stops[i]
  game.players[0].line = '2'
  game.phase = 'move'
  game.points = game.die = 2
  const destination = '豫园'
  const paid = useCard(game, 'transfer')
  function route(state: typeof game) {
    return legalMoves(state).find((x) => x.to === destination && x.path.includes('南京东路'))
  }
  const regular = route({ ...game, points: 3 })!
  const express = route(paid)!
  const after = move(paid, express)
  function scans(hidden: boolean) {
    let s = { ...after, players: after.players.map((p, i) => (i === 0 ? { ...p, hidden } : p)) }
    return [2, 3, 4].map((turn) => {
      s = probe({ ...s, phase: 'move', turn, probed: false, locked: false })
      const summary = evidence(s, 'hunter').find((x) => x.id === s.players[0].id)!
      return { ...summary, role: s.players[turn].role, clue: summary.reports.at(-1)! }
    })
  }
  return { regular, express, points: game.points, shown: scans(false), veiled: scans(true) }
}

export type FinalStatus = '撤离' | '被捕' | '滞留'
export function trialScore(results: FinalStatus[]) {
  return score({
    players: results.map((r) => ({ side: 'runner', escaped: r === '撤离', captured: r === '被捕' })),
  })
}
