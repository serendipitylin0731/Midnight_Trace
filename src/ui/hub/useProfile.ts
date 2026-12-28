import { useCallback, useEffect, useRef, useState } from 'react'
import { storageKey } from '../session'
import { type Profile, type Action, updateProfile } from './progress'
import { loadProfile, profileKey, saveProfile } from './profileStore'

export type Apply = (action: Action) => { before: Profile; next: Profile }

export function useProfile() {
  const [profile, render] = useState(() => loadProfile(Date.now()))
  const [saved, report] = useState(true)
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
    const next = updateProfile(source, action, now)
    if (next !== source || !ready.current || !working.current) {
      working.current = saveProfile(next)
      report(working.current)
      ready.current = true
    }
    if (current.current !== next) {
      current.current = next
      render(next)
    }
    return { before: source, next }
  }, [])
  useEffect(() => {
    const sync = () => {
      if (!document.hidden) apply({ type: 'refresh' })
    }
    const changed = (e: StorageEvent) => {
      if (e.key === storageKey(profileKey)) sync()
    }
    sync()
    const timer = window.setInterval(sync, 60000)
    window.addEventListener('storage', changed)
    document.addEventListener('visibilitychange', sync)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('storage', changed)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [apply])
  return { profile, saved, apply }
}
