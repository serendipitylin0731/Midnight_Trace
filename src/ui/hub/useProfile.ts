import { useCallback, useEffect, useRef, useState } from 'react'
import { storageKey } from '../session'
import { type Profile, type Action, refresh, updateProfile } from './progress'
import { awardFor, type Award } from './rewards'
import { loadProfile, profileKey, saveProfile } from './profileStore'
import { nextCheckDelay } from './calendar'

export type Apply = (action: Action) => { before: Profile; next: Profile; award?: Award }

export function useProfile() {
  const [profile, render] = useState(() => loadProfile(Date.now()))
  const [saved, report] = useState(true)
  const [queue, enqueue] = useState<Award[]>([])
  const dismiss = useCallback(() => enqueue((items) => items.slice(1)), [])
  const current = useRef(profile)
  const working = useRef(true)
  const ready = useRef(false)
  const apply: Apply = useCallback((action: Action) => {
    const now = Date.now()
    // Read current balances on each purchase, including changes in other tabs.
    // A blocked storage area must not discard this tab's in-memory progress.
    let source = current.current
    if (working.current) {
      const loaded = loadProfile(now)
      if (JSON.stringify(loaded) !== JSON.stringify(source)) source = loaded
    }
    // Settle the old period separately. An action at midnight may also spend
    // a ticket, and imported inventory is never itself a reward.
    const incoming = action.type === 'restore' ? action.profile : source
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
    let timer: number
    const tick = () => {
      timer = window.setTimeout(tick, nextCheckDelay(Date.now()))
      sync()
    }
    tick()
    window.addEventListener('storage', changed)
    document.addEventListener('visibilitychange', sync)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('storage', changed)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [apply])
  return { profile, saved, apply, pending: queue[0], dismiss }
}
