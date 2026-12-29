import { useEffect, useRef, useSyncExternalStore } from 'react'
import { read, save } from '../session'

const media = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null
const stored = media ? read<unknown>('city-animation', null) : null
let override = typeof stored === 'boolean' ? stored : null
const listeners = new Set<() => void>()
function listen(onChange: () => void) {
  listeners.add(onChange)
  media?.addEventListener('change', onChange)
  return () => {
    listeners.delete(onChange)
    media?.removeEventListener('change', onChange)
  }
}
export function useCityMotion() {
  return useSyncExternalStore(listen, () => override ?? !media?.matches)
}
export function switchCityMotion(next: boolean) {
  override = next
  save('city-animation', next)
  listeners.forEach((change) => change())
}

// The canvas has the same crop as the city painting (object-fit:cover). Keep
// transport in world coordinates, including on high DPI and rotated screens.
export function CityMotion({ board, paused, custom }: { board: string; paused: boolean; custom: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const enabled = useCityMotion()
  const time = useRef(0)
  useEffect(() => {
    if (!enabled || paused) return
    const element = ref.current

    if (!element) return
    let cancelled = false
    let stop: (() => void) | undefined
    // The station painting also serves as the fallback when motion is disabled
    // or the renderer cannot load. A late response must not restart a hidden view.
    import('./paintConcourse')
      .then(({ animateCity }) => {
        if (cancelled) return
        element.hidden = false
        stop = animateCity(element, board, custom, time)
      })
      .catch(() => {
        if (!cancelled) element.hidden = true
      })
    return () => {
      cancelled = true
      stop?.()
    }
  }, [board, enabled, custom, paused])
  return enabled ? <canvas ref={ref} aria-hidden className="station-motion" data-harbor={board} /> : null
}
