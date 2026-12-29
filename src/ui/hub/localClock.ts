import { useSyncExternalStore } from 'react'

// Tickets and local daylight share a single minute boundary timer.
const listeners = new Set<() => void>()
let timer: number | undefined

function schedule() {
  window.clearTimeout(timer)
  if (!document.hidden) timer = window.setTimeout(sync, 60_000 - (Date.now() % 60_000))
}
function sync() {
  schedule()
  for (const notify of listeners) notify()
}
function subscribe(notify: () => void) {
  listeners.add(notify)
  if (listeners.size === 1) {
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('focus', sync)
    window.addEventListener('pageshow', sync)
    schedule()
  }
  return () => {
    listeners.delete(notify)
    if (listeners.size) return
    window.clearTimeout(timer)
    document.removeEventListener('visibilitychange', sync)
    window.removeEventListener('focus', sync)
    window.removeEventListener('pageshow', sync)
  }
}
function localMinute() {
  const now = new Date()
  return String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0')
}
export function useTicketTime() {
  return useSyncExternalStore(subscribe, localMinute)
}

const localHour = () => new Date().getHours()
export function useLocalHour() {
  return useSyncExternalStore(subscribe, localHour)
}
