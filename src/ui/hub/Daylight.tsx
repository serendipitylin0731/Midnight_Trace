import { useStationClock } from './localClock'
import { periodAt } from './cityRoutes'

export function useDaylight() {
  const clock = useStationClock()
  const [hour, minute] = clock.time.split(':').map(Number)
  return { ...clock, period: periodAt(hour), minute: hour * 60 + minute }
}
