import { useBeijingHour } from './localClock'
import { periodAt, times, type TimeSetting } from './cityRoutes'

export function useDaylight() {
  return { period: periodAt(useBeijingHour()) }
}

// Only the shop owns a temporary time selection. Closing its preview
// leaves the hall, character showcase and ticket clock on Beijing time.
export function PreviewTimePicker({
  value,
  change,
}: {
  value: TimeSetting
  change: (value: TimeSetting) => void
}) {
  return (
    <div className="light-picker" role="group" aria-label="预览时段">
      {(Object.keys(times) as TimeSetting[]).map((id) => (
        <button key={id} data-time={id} aria-pressed={value === id} onClick={() => change(id)}>
          {times[id]}
        </button>
      ))}
    </div>
  )
}
