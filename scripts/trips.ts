import type { Leg } from '../src/game/types'

// The adjudicator may end an itinerary before the selected destination.
// Arriving at a hub and changing platforms alone don't count as rides.
export function rode(legs: ReadonlyArray<Pick<Leg, 'line' | 'steps'>>, reached: number, line: string) {
  for (const leg of legs) {
    if (reached <= 0) break
    if (leg.steps > 0 && leg.line === line) return true
    reached -= leg.steps
  }
  return false
}
