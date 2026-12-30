// All persisted times are Unix milliseconds. A sample is anchored to the
// monotonic clock so editing the browser's clock cannot advance a game day.
let anchor: { epoch: number; tick: number } | undefined
let pending: Promise<void> | undefined
const listeners = new Set<() => void>()

export function gameNow() {
  return anchor ? Math.floor(anchor.epoch + (performance.now() - anchor.tick)) : Date.now()
}
export const hasServerTime = () => !!anchor

export function onClockSync(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

async function readClock() {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 2000)
  const start = performance.now()
  try {
    const response = await fetch('./api/time', { cache: 'no-store', signal: controller.signal })
    if (!response.ok) return
    const { now } = await response.json()
    const end = performance.now()
    if (!Number.isSafeInteger(now) || now < 0 || now >= 8640000000000000 || end - start > 2000) return
    // Approximate one-way travel time with half the round trip.
    anchor = { epoch: now, tick: (start + end) / 2 }
  } catch {
    // Preserve a good sample if the connection drops.
    return
  } finally {
    window.clearTimeout(timeout)
  }
  for (const listener of listeners) listener()
}

export function syncGameClock() {
  if (location.protocol === 'file:') return Promise.resolve()
  return (pending ??= readClock().finally(() => {
    pending = undefined
  }))
}
