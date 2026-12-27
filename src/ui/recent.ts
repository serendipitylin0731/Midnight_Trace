import { packSession, read, resumeSession, save, type Session } from './session'

export interface Recent {
  at: number
  match: Session
}

export const slots = 3

// Finished games and suspended games have separate limits. A session enters
// this list only on replacement, never once per turn, reload or manual pause.
function keep(entries: Recent[]) {
  let playing = 0,
    finished = 0
  return entries.filter(({ match }) => (match.s.winner ? ++finished <= slots : ++playing <= slots))
}
export function hasStarted({ s }: Session) {
  return s.round > 1 || s.turn > 0 || s.phase !== 'roll'
}
export function park(entries: Recent[], active: Session, taking?: Recent, at = Date.now()): Recent[] {
  const rest = taking ? entries.filter((t) => t !== taking) : entries
  if (!hasStarted(active)) return rest
  return keep([{ at, match: active }, ...rest])
}
export function readRecent(): Recent[] {
  const raw = read<unknown>('recent', [])
  if (!Array.isArray(raw)) return []
  const entries: Recent[] = []
  for (const row of raw.slice(0, slots * 2)) {
    if (!row || !Number.isSafeInteger(row.at) || row.at < 0 || row.at > 8.64e15) continue
    const match = resumeSession(row.match)
    if (match && hasStarted(match)) entries.push({ at: row.at, match })
  }
  return keep(entries)
}
export function saveRecent(entries: Recent[]) {
  return save(
    'recent',
    keep(entries).map(({ at, match }) => ({ at, match: packSession(match) })),
  )
}
