import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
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

type Props = { board: string; paused: boolean; title: string; index: number; theme?: string }
export function CityMotion({ board, paused, title, index, theme }: Props) {
  const base = useRef<HTMLCanvasElement>(null)
  const ref = useRef<HTMLCanvasElement>(null)
  const enabled = useCityMotion()
  const time = useRef(2.7)
  const [renderer, ready] = useState<typeof import('./paintConcourse')>()
  useEffect(() => {
    const element = base.current
    const city = element?.parentElement?.querySelector<HTMLImageElement>('.city-art')
    const decor = element?.parentElement?.querySelector<HTMLImageElement>('.theme-front') ?? null
    if (!element || !city) return
    let cancelled = false
    let stop: (() => void) | undefined
    Promise.all([import('./paintConcourse'), city.decode(), decor?.decode().catch(() => null)])
      .then(([scene]) => {
        if (cancelled) return
        stop = scene.buildStation(element, board, title, index, city, decor?.naturalWidth ? decor : null)
        if (stop) ready(scene)
        else element.hidden = true
      })
      .catch(() => {
        if (!cancelled) element.hidden = true
      })
    return () => {
      cancelled = true
      stop?.()
    }
  }, [board, index, title, theme])
  useEffect(() => {
    if (!renderer || !enabled || paused || !ref.current) return
    return renderer.animateCity(ref.current, board, time, index)
  }, [board, index, enabled, renderer, paused])
  return (
    <>
      <canvas ref={base} aria-hidden className="station-setting" />
      {enabled && renderer && <canvas ref={ref} aria-hidden className="station-motion" data-harbor={board} />}
    </>
  )
}
