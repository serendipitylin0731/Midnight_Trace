import { useSyncExternalStore } from 'react'
import { read, save } from '../session'
import { useLocalHour } from './localClock'
import { periodAt, times, type TimeSetting } from './cityRoutes'

const key = 'station-daylight'
const previous = read<TimeSetting>(key, 'auto')
let choice: TimeSetting = typeof previous === 'string' && Object.hasOwn(times, previous) ? previous : 'auto'
const listeners = new Set<() => void>()
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
export function setDaylight(next: TimeSetting) {
  choice = next
  save(key, next)
  listeners.forEach((listener) => listener())
}
export function useDaylight() {
  const selected = useSyncExternalStore(subscribe, () => choice)
  const local = periodAt(useLocalHour())
  return { selected, local, period: selected === 'auto' ? local : selected }
}
export function TimePicker({
  value,
  change,
  preview = false,
}: {
  value: TimeSetting
  change: (value: TimeSetting) => void
  preview?: boolean
}) {
  return (
    <div className="light-picker" role="group" aria-label={preview ? '预览时段' : '大厅时段'}>
      {(Object.keys(times) as TimeSetting[]).map((id) => (
        <button key={id} data-time={id} aria-pressed={value === id} onClick={() => change(id)}>
          {times[id]}
        </button>
      ))}
    </div>
  )
}
