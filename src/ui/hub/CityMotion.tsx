import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useDaylight } from './Daylight'
import type { TimeOfDay } from './cityRoutes'
import type { Waterfront } from './landmarks'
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

type Props = {
  board: string
  paused: boolean
  title: string
  index: number
  theme: string
  previewPeriod?: TimeOfDay
}
export function CityMotion({ board, paused, title, index, theme, previewPeriod }: Props) {
  const active = useDaylight()
  const period = previewPeriod ?? active.period
  const base = useRef<HTMLCanvasElement>(null)
  const glass = useRef<HTMLCanvasElement>(null)
  const ref = useRef<HTMLCanvasElement>(null)
  const enabled = useCityMotion()
  const time = useRef(2.7)
  const [renderer, ready] = useState<{ scene: typeof import('./paintConcourse'); waterfront: Waterfront }>()
  useEffect(() => {
    const element = base.current
    const front = glass.current
    if (!element || !front) return
    let cancelled = false
    let stop: (() => void) | undefined
    element.dataset.preparing = ''
    import('./paintConcourse')
      .then(async (scene) => {
        if (cancelled) return
        const waterfront = await scene.prepareStation(board, theme, period)
        if (cancelled) return
        stop = scene.buildStation(element, front, board, title, index, waterfront)
        if (stop) ready({ scene, waterfront })
        else element.hidden = true
      })
      .catch(() => {
        if (!cancelled) element.hidden = true
      })
      .finally(() => {
        if (!cancelled) delete element.dataset.preparing
      })
    return () => {
      cancelled = true
      stop?.()
    }
  }, [board, index, title, theme, period])
  useEffect(() => {
    if (!renderer || !enabled || paused || !ref.current) return
    return renderer.scene.animateCity(ref.current, board, time, index, renderer.waterfront)
  }, [board, index, enabled, renderer, paused])
  return (
    <>
      <canvas ref={base} aria-hidden className="station-setting" data-city={board} />
      {enabled && renderer && <canvas ref={ref} aria-hidden className="station-motion" data-harbor={board} />}
      <canvas ref={glass} aria-hidden className="station-glass" />
    </>
  )
}

export function SkyCover({
  board,
  theme,
  period,
  className = 'asset-scene',
}: {
  board: string
  theme: string
  period: TimeOfDay
  className?: string
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let cancelled = false
    const el = canvas.current!
    el.dataset.preparing = ''
    import('./paintConcourse')
      .then(async (scene) => {
        if (cancelled) return
        const art = await scene.prepareStation(board, theme, period)
        if (!cancelled) scene.drawCover(el, board, art)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) delete el.dataset.preparing
      })
    return () => {
      cancelled = true
    }
  }, [board, period, theme])
  return <canvas ref={canvas} width={352} height={206} className={className} aria-hidden="true" />
}
