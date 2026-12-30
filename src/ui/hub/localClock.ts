import { useSyncExternalStore } from 'react'
import { gameNow, hasServerTime, onClockSync } from '../gameClock'
import { beijingHour, beijingTime } from './calendar'

// Tickets and hall daylight share a single minute boundary timer.
const listeners = new Set<() => void>()
let timer: number | undefined
let unsubscribe: (() => void) | undefined

function schedule() {
  window.clearTimeout(timer)
  if (!document.hidden) timer = window.setTimeout(sync, 60_000 - (gameNow() % 60_000))
}
function sync() {
  schedule()
  for (const notify of listeners) notify()
}
function subscribe(notify: () => void) {
  listeners.add(notify)
  if (listeners.size === 1) {
    unsubscribe = onClockSync(sync)
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('focus', sync)
    window.addEventListener('pageshow', sync)
    schedule()
  }
  return () => {
    listeners.delete(notify)
    if (listeners.size) return
    unsubscribe?.()
    window.clearTimeout(timer)
    document.removeEventListener('visibilitychange', sync)
    window.removeEventListener('focus', sync)
    window.removeEventListener('pageshow', sync)
  }
}
const minute = () => beijingTime(gameNow())
export function useTicketTime() {
  return useSyncExternalStore(subscribe, minute)
}

const hour = () => beijingHour(gameNow())
export function useBeijingHour() {
  return useSyncExternalStore(subscribe, hour)
}
export function useServerTime() {
  return useSyncExternalStore(subscribe, hasServerTime)
}
