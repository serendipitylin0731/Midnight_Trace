import { usableFootage, type Footage } from './review'
import { validSave, validSettings } from './saves'
import type { BoardMap, GameState, Settings } from '../game/types'
import { createGame, visibleLogs } from '../game/engine'
import { boards, entry } from '../maps/catalog'
import { roleIds } from '../game/roles'

export interface Session {
  board: string
  s: GameState
  humans: string[]
  viewer: string
  pass: boolean
  seed: number
  elapsedMs?: number
  history?: Footage
}
export function fresh(
  map: BoardMap,
  settings: Settings,
  humans = ['runner1'],
  seed = Math.floor(Math.random() * 2 ** 32),
): Session {
  const s = createGame(map, settings, seed)
  return {
    board: entry(map).id,
    elapsedMs: 0,
    history: { origins: s.players.map((p) => p.station), steps: [] },
    s,
    humans,
    viewer: humans[0] || s.players[0].id,
    pass: humans.length > 1,
    seed,
  }
}
export function personalLogs(s: GameState, id: string) {
  const viewer = s.players.find((p) => p.id === id)!
  const peers = s.players.filter((p) => p.side === viewer.side && p.id !== id)
  return visibleLogs(s, viewer.side).filter(
    (l) =>
      !['card', 'roll', 'chance'].includes(l.type) ||
      (!peers.some((p) => l.text.includes(p.name)) && !l.text.startsWith('重掷得到')),
  )
}
export function save(key: string, value: unknown) {
  try {
    localStorage.setItem('metro:2.0:' + key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
export function read<T>(key: string, def: T): T {
  try {
    return JSON.parse(localStorage.getItem('metro:2.0:' + key) ?? 'null') ?? def
  } catch {
    return def
  }
}
export function packSession(game: Session) {
  return { ...game, s: { ...game.s, map: undefined } }
}
// Reattach the installed board instead of trusting a second copy from storage.
// An incomplete replay is optional, even when a playable save is valid.
export function resumeSession(value: unknown): Session | null {
  try {
    const game = value as Session | null
    const map = boards.find((b) => b.id === game?.board)?.board
    if (!game || !map || !validSave(game, map)) return null
    const resumed: Session = {
      ...game,
      s: { ...game.s, map },
      pass: game.humans.length > 1 && game.s.phase !== 'end',
    }
    if (!Number.isSafeInteger(game.elapsedMs) || (game.elapsedMs ?? 0) < 0) delete resumed.elapsedMs
    if (!usableFootage(game.history, resumed.s)) delete resumed.history
    return resumed
  } catch {
    return null
  }
}
export function restore(): Session {
  return resumeSession(read('current', null)) ?? fresh(boards[0].board, boards[0].board.settings)
}
export function settingsFor(map: BoardMap) {
  const value = read<Settings>('settings:' + entry(map).id, map.settings)
  return validSettings(value, map) ? value : map.settings
}
export function seats(settings: Settings) {
  return (['runner', 'hunter'] as const).flatMap((side) => {
    const count = side === 'runner' ? settings.runners : settings.hunters
    const lineup = (side === 'runner' ? settings.runnerRoles : settings.hunterRoles) ?? roleIds(side)
    return Array.from({ length: count }, (_, i) => ({ id: side + (i + 1), side, index: i, role: lineup[i] }))
  })
}
