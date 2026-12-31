import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { lightAt } from './dayCycle'
import type { LightLayers } from './lightLayers'
import { gameNow } from '../gameClock'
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
  minute: number
  live?: boolean
  monitor?: HTMLCanvasElement | null
}
type Station = Pick<Props, 'board' | 'title' | 'index'> & {
  scene: typeof import('./paintConcourse')
  layers: LightLayers
}

export function CityMotion({ board, paused, title, index, theme, minute, live = true, monitor }: Props) {
  const { from, to } = lightAt(minute)
  const light = useRef(lightAt(minute))
  const controller = useRef<ReturnType<Station['scene']['buildStation']>>(undefined)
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
        const layers = await scene.prepareStation(board, theme, from, to)
        if (!cancelled) ready({ scene, layers, board, title, index })
      })
      .catch(() => {
        if (!cancelled) delete element.dataset.preparing
      })
    return () => {
      cancelled = true
    }
  }, [board, index, title, theme, from, to])

  // The label may change while both lighting layers stay mounted. Sample
  // fractions of the current local minute without restarting city traffic.
  useLayoutEffect(() => {
    if (!renderer || renderer.layers.first.route.period !== from || renderer.layers.last.route.period !== to)
      return
    const update = () => {
      if (document.hidden) return
      light.current = lightAt(minute + (live ? (gameNow() % 60_000) / 60_000 : 0))
      controller.current?.relight()
      if (!enabled) project.current?.(0)
    }
    update()
    if (!live || paused) return
    const id = window.setInterval(update, 2000)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', update)
    }
  }, [minute, from, to, renderer, live, paused, enabled])

  useLayoutEffect(() => {
    if (!renderer) return
    const { scene, board, title, index, layers } = renderer
    const element = base.current!
    const stage = scene.buildStation(element, glass.current!, board, title, index, layers, light, !enabled)
    controller.current = stage
    delete element.dataset.preparing
    if (!stage) element.hidden = true
    return () => {
      stage?.dispose()
      controller.current = undefined
    }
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
      if (t > 0 && t < next) return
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
    const { scene, board, index, layers } = renderer
    return scene.animateCity(ref.current, board, time, index, layers, light, project)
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
  minute,
  className = 'asset-scene',
}: {
  board: string
  theme: string
  minute: number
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
        const light = lightAt(minute)
        const art = await scene.prepareStation(board, theme, light.from, light.to)
        if (cancelled) return
        paint = () => {
          scene.drawCover(el, board, art, light)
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
  }, [board, minute, theme])
  return <canvas ref={canvas} width={352} height={206} className={className} aria-hidden="true" />
}
