import { useCallback, useEffect, useRef, useState } from 'react'
import { storageKey } from '../session'
import { gameNow, hasServerTime, syncGameClock } from '../gameClock'
import { type Profile, type Action, alignServerDay, refresh, updateProfile } from './progress'
import { awardFor, type Award } from './rewards'
import { loadProfile, profileKey, saveProfile } from './profileStore'
import { nextCheckDelay } from './calendar'

export type Apply = (action: Action) => { before: Profile; next: Profile; award?: Award }

function align(p: Profile, now: number) {
  return hasServerTime() ? alignServerDay(p, now) : p
}

export function useProfile() {
  const [profile, render] = useState(() => {
    const now = gameNow()
    return align(loadProfile(now), now)
  })
  const [saved, report] = useState(true)
  const [queue, enqueue] = useState<Award[]>([])
  const dismiss = useCallback(() => enqueue((items) => items.slice(1)), [])
  const current = useRef(profile)
  const working = useRef(true)
  const ready = useRef(false)
  const apply: Apply = useCallback((action: Action) => {
    const now = gameNow()
    // Read current balances on each purchase, including changes in other tabs.
    // A blocked storage area must not discard this tab's in-memory progress.
    let source = current.current
    if (working.current) {
      const loaded = loadProfile(now)
      if (JSON.stringify(loaded) !== JSON.stringify(source)) source = loaded
    }
    // Settle the old period separately. An action at midnight may also spend
    // a ticket, and imported inventory is never itself a reward.
    const incoming = align(action.type === 'restore' ? action.profile : source, now)
    const before = refresh(incoming, now)
    const carry = awardFor(incoming, before, { type: 'refresh' })
    const next = action.type === 'restore' ? before : updateProfile(before, action, now)
    const award = awardFor(before, next, action)
    if (action.type === 'restore') enqueue([])
    if (carry) enqueue((items) => [...items, carry])
    // A match or lesson renders its own receipt after the closing animation.
    if (
      award &&
      (action.type === 'attend' ||
        action.type === 'claim' ||
        action.type === 'autoStage' ||
        action.type === 'swap' ||
        action.type === 'order' ||
        action.type === 'activateBond' ||
        action.type === 'convertCopies' ||
        action.type === 'redeemHero' ||
        action.type === 'dispatchSupply' ||
        action.type === 'craft')
    )
      enqueue((items) => [...items, award])
    if (next !== source || !ready.current || !working.current) {
      working.current = saveProfile(next)
      report(working.current)
      ready.current = true
    }
    if (current.current !== next) {
      current.current = next
      render(next)
    }
    return { before, next, award }
  }, [])
  useEffect(() => {
    const sync = () => {
      if (!document.hidden) apply({ type: 'refresh' })
    }
    const changed = (e: StorageEvent) => {
      if (e.key === storageKey(profileKey)) sync()
    }
    let timer: number | undefined
    let disposed = false
    const tick = () => {
      window.clearTimeout(timer)
      if (disposed || document.hidden) return
      timer = window.setTimeout(tick, nextCheckDelay(gameNow()))
      sync()
    }
    const resume = () => {
      if (!document.hidden) void syncGameClock().then(tick)
    }
    tick()
    const calibration = window.setInterval(resume, 5 * 60_000)
    window.addEventListener('storage', changed)
    window.addEventListener('focus', resume)
    window.addEventListener('online', resume)
    window.addEventListener('pageshow', resume)
    document.addEventListener('visibilitychange', resume)
    return () => {
      disposed = true
      window.clearTimeout(timer)
      window.clearInterval(calibration)
      window.removeEventListener('storage', changed)
      window.removeEventListener('focus', resume)
      window.removeEventListener('online', resume)
      window.removeEventListener('pageshow', resume)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [apply])
  return { profile, saved, apply, pending: queue[0], dismiss }
}
