import { useMemo, useSyncExternalStore } from 'react'
import { gameNow, hasServerTime, onClockSync } from '../gameClock'
import { read, save, storageKey } from '../session'
import { beijingTime } from './calendar'
import { defaultZone, deviceZone, systemZone, validZone, zoneClock } from './timeZones'

const zoneKey = 'station-timezone'
const savedZone = () => validZone(read<unknown>(zoneKey, defaultZone))
let choice = savedZone()
const resolveZone = () => (choice === deviceZone ? systemZone() : choice)
let currentZone = resolveZone()

export function chooseStationZone(zone: string) {
  choice = validZone(zone)
  save(zoneKey, choice)
  sync()
}
function readZone(event: StorageEvent) {
  if (event.key !== storageKey(zoneKey) && event.key !== null) return
  choice = savedZone()
  sync()
}

// Tickets and hall daylight share a single minute boundary timer.
const listeners = new Set<() => void>()
let timer: number | undefined
let unsubscribe: (() => void) | undefined

function schedule() {
  window.clearTimeout(timer)
  if (!document.hidden) timer = window.setTimeout(sync, 60_000 - (gameNow() % 60_000))
}
function sync() {
  currentZone = resolveZone()
  if (listeners.size) schedule()
  for (const notify of listeners) notify()
}
function subscribe(notify: () => void) {
  listeners.add(notify)
  if (listeners.size === 1) {
    currentZone = resolveZone()
    unsubscribe = onClockSync(sync)
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('focus', sync)
    window.addEventListener('pageshow', sync)
    window.addEventListener('storage', readZone)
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
    window.removeEventListener('storage', readZone)
  }
}
const minute = () => beijingTime(gameNow())
export function useTicketTime() {
  return useSyncExternalStore(subscribe, minute)
}

const selectedZone = () => choice
const activeZone = () => currentZone
const stationMinute = () => Math.floor(gameNow() / 60_000)
export function useStationClock() {
  const choice = useSyncExternalStore(subscribe, selectedZone)
  const zone = useSyncExternalStore(subscribe, activeZone)
  const minute = useSyncExternalStore(subscribe, stationMinute)
  return useMemo(() => ({ choice, zone, ...zoneClock(zone, minute * 60_000) }), [choice, zone, minute])
}
export function useServerTime() {
  return useSyncExternalStore(subscribe, hasServerTime)
}
