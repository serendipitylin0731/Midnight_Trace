import type { Session } from './session'

export interface Recent {
  at: number
  match: Session
}
export const slots = 3
export function hasStarted({ s }: Session) {
  return s.round > 1 || s.turn > 0 || s.phase !== 'roll'
}

// Short-lived replays are available from the results and career screens only
// while this page is open. Never retain unfinished games or write board data.
export function rememberResult(entries: Recent[], match: Session, at = Date.now()): Recent[] {
  if (!match.s.winner || match.s.phase !== 'end' || match.surrendered || !match.humans.length) return entries
  if (entries.some((row) => row.match.runId === match.runId)) return entries
  return [{ at, match }, ...entries].slice(0, slots)
}
