import { useStationClock } from './localClock'
import { periodAt } from './cityRoutes'

export function useDaylight() {
  const clock = useStationClock()
  return { ...clock, period: periodAt(Number(clock.time.slice(0, 2))) }
}
