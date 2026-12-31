import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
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
  monitor?: HTMLCanvasElement | null
}
type Station = Pick<Props, 'board' | 'title' | 'index'> & {
  scene: typeof import('./paintConcourse')
  waterfront: Waterfront
}

export function CityMotion({ board, paused, title, index, theme, monitor }: Props) {
  const { period } = useDaylight()
  const base = useRef<HTMLCanvasElement>(null)
  const glass = useRef<HTMLCanvasElement>(null)
  const ref = useRef<HTMLCanvasElement>(null)
  const enabled = useCityMotion()
  const time = useRef(2.7)
  const [renderer, ready] = useState<Station>()
  const project = useRef<((time: number) => void) | undefined>(undefined)

  // Leave the last complete station playing while the next city's art decodes.
  // An older request must never repaint a later selection or a cancelled draft.
  useEffect(() => {
    const element = base.current!
    let cancelled = false
    element.dataset.preparing = ''
    import('./paintConcourse')
      .then(async (scene) => {
        if (cancelled) return
        const waterfront = await scene.prepareStation(board, theme, period)
        if (!cancelled) ready({ scene, waterfront, board, title, index })
      })
      .catch(() => {
        if (!cancelled) delete element.dataset.preparing
      })
    return () => {
      cancelled = true
    }
  }, [board, index, title, theme, period])

  useLayoutEffect(() => {
    if (!renderer) return
    const { scene, board, title, index, waterfront } = renderer
    const element = base.current!
    const stop = scene.buildStation(element, glass.current!, board, title, index, waterfront, !enabled)
    delete element.dataset.preparing
    if (!stop) element.hidden = true
    return stop
  }, [renderer, enabled])

  // The atlas borrows the same three layers and train clock. Closing the
  // drawer just disconnects the small screen, leaving the scene in place.
  useLayoutEffect(() => {
    if (!monitor || !renderer) return
    const ctx = monitor.getContext('2d', { alpha: false })
    if (!ctx) return
    const layers = [base.current, ref.current, glass.current]
    let next = 0
    project.current = (t) => {
      if (t < next) return
      next = t + 1 / 30
      for (const layer of layers) if (layer) ctx.drawImage(layer, 0, 0, monitor.width, monitor.height)
    }
    project.current(0)
    monitor.dataset.built = renderer.board
    return () => {
      project.current = undefined
    }
  }, [enabled, monitor, renderer])

  useLayoutEffect(() => {
    if (!renderer || !enabled || paused || !ref.current) return
    const { scene, board, index, waterfront } = renderer
    return scene.animateCity(ref.current, board, time, index, waterfront, project)
  }, [enabled, renderer, paused])
  return (
    <>
      <canvas ref={base} aria-hidden className="station-setting" data-city={board} />
      {enabled && renderer && (
        <canvas ref={ref} aria-hidden className="station-motion" data-harbor={renderer.board} />
      )}
      <canvas ref={glass} aria-hidden className="station-glass" />
    </>
  )
}

// Build small skyline previews over successive frames. Cancelling a page
// removes any queued work before it can touch a reused canvas.
const covers = new Set<() => void>()
function nextCover() {
  const entry = covers.values().next().value
  if (!entry) return
  covers.delete(entry)
  entry()
  if (covers.size) requestAnimationFrame(nextCover)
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
    let paint: (() => void) | undefined
    el.dataset.preparing = ''
    import('./paintConcourse')
      .then(async (scene) => {
        if (cancelled) return
        const art = await scene.prepareStation(board, theme, period)
        if (cancelled) return
        paint = () => {
          scene.drawCover(el, board, art)
          delete el.dataset.preparing
        }
        if (covers.size === 0) requestAnimationFrame(nextCover)
        covers.add(paint)
      })
      .catch(() => {
        if (!cancelled) delete el.dataset.preparing
      })
    return () => {
      cancelled = true
      if (paint) covers.delete(paint)
    }
  }, [board, period, theme])
  return <canvas ref={canvas} width={352} height={206} className={className} aria-hidden="true" />
}
