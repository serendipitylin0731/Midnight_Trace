import type { Recent } from './recent'
import type { Session } from './session'
import { cityRules } from './saves'

// This clock belongs to the local UI. Neither the referee nor an AI receives
// a time value. An older save with no stopwatch must stay unmeasured.
export class MatchClock {
  private since?: number
  constructor(private duration: number | undefined) {}
  set(active: boolean, now: number) {
    if (this.duration === undefined) return
    if (active) this.since ??= now
    else if (this.since !== undefined) {
      this.duration += Math.max(0, now - this.since)
      this.since = undefined
    }
  }
  capture(game: Session, now: number): Session {
    if (this.duration === undefined) return game
    const active = this.since === undefined ? 0 : Math.max(0, now - this.since)
    return { ...game, elapsedMs: Math.round(this.duration + active) }
  }
}

export function displayDuration(ms: number) {
  const s = Math.max(1, Math.round(ms / 1000))
  const minutes = Math.floor(s / 60)
  const seconds = s % 60
  return ((minutes ? minutes + ' 分' : '') + (seconds ? ' ' + seconds + ' 秒' : '')).trim()
}

export function localAverage(game: Session, recent: Recent[]) {
  if (!game.s.winner || !game.elapsedMs) return
  const seats = [...game.humans].sort().join('/')
  const times = [game.elapsedMs]
  for (const { match } of recent) {
    if (match.board !== game.board || !match.s.winner || !match.elapsedMs) continue
    if ([...match.humans].sort().join('/') !== seats) continue
    if (
      match.s.settings.runners !== game.s.settings.runners ||
      match.s.settings.hunters !== game.s.settings.hunters
    )
      continue
    if (cityRules.some((field) => match.s.settings[field] !== game.s.settings[field])) continue
    times.push(match.elapsedMs)
  }
  if (times.length > 1) return { n: times.length, ms: times.reduce((x, y) => x + y, 0) / times.length }
}
