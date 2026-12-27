import { useSyncExternalStore } from 'react'

const listeners = new Set<() => void>()
const watch = (notify: () => void) => {
  listeners.add(notify)
  return () => listeners.delete(notify)
}
let open = 0
export function registerDialog() {
  open++
  for (const notify of listeners) notify()
  return () => {
    open--
    for (const notify of listeners) notify()
  }
}
export function useDialogOpen() {
  return useSyncExternalStore(watch, () => open > 0)
}
