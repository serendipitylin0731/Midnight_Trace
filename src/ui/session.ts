import { allowedTeam, resizeTeams } from '../teamSizes'
import type { Positions } from '../game/setup'
import { usableFootage, type Footage } from './review'
import { validSave } from './saves'
import type { BoardMap, GameState, Settings } from '../game/types'
import { createGame, visibleLogs } from '../game/engine'
import { boards, entry } from '../maps/catalog'
import { roleIds } from '../game/roles'

export interface Preparation {
  map: BoardMap
  settings: Settings
  humans: string[]
  seed: number
}
export function newSeed() {
  return crypto.getRandomValues(new Uint32Array(1))[0]
}
export interface Session {
  waiting?: boolean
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
  seed = newSeed(),
  positions?: Positions,
): Session {
  const s = createGame(map, settings, seed, positions)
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
// This rules revision cannot safely replay old whole-line reports or
// restore retired map variants. Leave 3.0 records untouched for older builds.
// Cosmetic preferences, passports and loadouts remain shared.
export function storageKey(key: string) {
  const matchData = ['current', 'recent'].includes(key) || key.startsWith('settings:')
  return (matchData ? 'metro:3.1:' : 'metro:2.0:') + key
}
export function save(key: string, value: unknown) {
  try {
    localStorage.setItem(storageKey(key), JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
export function read<T>(key: string, def: T): T {
  try {
    return JSON.parse(localStorage.getItem(storageKey(key)) ?? 'null') ?? def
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
  return (
    resumeSession(read('current', null)) ?? {
      ...fresh(boards[0].board, boards[0].board.settings),
      waiting: true,
    }
  )
}
export function settingsFor(map: BoardMap) {
  // Old knob values and secret lineups must never override a city's rule.
  const value = read<Pick<Settings, 'runners' | 'hunters'> | null>('settings:' + entry(map).id, null)
  return value &&
    (value.runners !== map.settings.runners || value.hunters !== map.settings.hunters) &&
    allowedTeam(map, value.runners, value.hunters)
    ? resizeTeams(map, map.settings, { runners: value.runners, hunters: value.hunters })
    : map.settings
}
export function seats(settings: Settings) {
  return (['runner', 'hunter'] as const).flatMap((side) => {
    const count = side === 'runner' ? settings.runners : settings.hunters
    const lineup = (side === 'runner' ? settings.runnerRoles : settings.hunterRoles) ?? roleIds(side)
    return Array.from({ length: count }, (_, i) => ({ id: side + (i + 1), side, index: i, role: lineup[i] }))
  })
}
