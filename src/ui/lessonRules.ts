import { cityBoard } from '../maps/catalog'
import { createGame, legalMoves, move, probe, useCard } from '../game/engine'
import { footprint, type SweepKind } from '../game/intel'
import { centerBlock, projection } from '../game/sight'
import { score } from '../game/score'

// A disposable exercise, never a clone of a player's live match. Setting
// stations and the initial die avoids randomness. Everything the player tests
// below (a pass, a journey, a paid scan and scoring) goes through game rules.
export function practiceBoard() {
  const map = cityBoard('shanghai')
  const game = createGame(
    map,
    {
      ...map.settings,
      hunters: 3,
      chances: 0,
      runners: 2,
      runnerRoles: ['guide', 'swift'],
      hunterRoles: ['hound', 'dispatch', 'ace'],
      radius: 2,
      interval: 0,
    },
    72103,
  )
  const stops = ['人民广场', '花桥', '静安寺', '世纪大道', '老西门']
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
  // A fixed, isolated training position. The learner can change the
  // center, the runner's cloak and the presence of a decoy independently.
  function scan(center: string, hidden: boolean, decoy: boolean, kind: SweepKind = 'focus') {
    const frame: typeof after = {
      ...after,
      turn: 2,
      round: 2,
      phase: 'move',
      points: 3,
      usedCard: null,
      mods: {},
      players: after.players.map((p, i) => (i === 0 ? { ...p, hidden } : p)),
      intel: {
        ...after.intel,
        energy: 7,
        echoes: decoy ? [{ kind: 'decoy', station: '南京东路', through: 3, path: [] }] : [],
      },
    }
    const order = { kind, center }
    const block = centerBlock(map, frame.players[2], center)
    const area = block ? null : footprint(frame, order)
    const result = probe(frame, order)
    return {
      block,
      area,
      report: result.intel.reports.at(-1),
      energy: result.intel.energy,
      next: result.intel.next,
    }
  }
  return { regular, express, points: game.points, scan, map, scope: projection(map, after.players[2]) }
}

export type FinalStatus = '撤离' | '被捕' | '滞留'
export function trialScore(results: FinalStatus[]) {
  return score({
    players: results.map((r) => ({ side: 'runner', escaped: r === '撤离', captured: r === '被捕' })),
  })
}
