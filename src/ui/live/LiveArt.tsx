import { useEffect, useRef } from 'react'
import { lantern } from './lantern'
import { orrery } from './orrery'
import { Acting, duration, period } from './acting'
import { framing, puppet } from './puppet'
import type { Performance } from '../skinSeries'

const scenes = { origami: lantern, orrery }

// Keep illustration and projection at the same intrinsic ratio. CSS then
// applies the identical contain/cover crop in every view, including phones.
export function LiveArt({
  source,
  kind,
  play,
  paused,
}: {
  source: HTMLImageElement
  kind: Performance
  play: number
  paused: boolean
}) {
  const surface = useRef<HTMLCanvasElement>(null)
  const request = useRef<() => void>(() => {})
  const refresh = useRef<() => void>(() => {})
  const frozen = useRef(paused)
  useEffect(() => {
    const el = surface.current!
    const g = el.getContext('2d')
    if (!g) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const actor = new Acting(kind)
    let model: ReturnType<typeof puppet> | undefined
    let inView = false,
      manual = false,
      frame = 0,
      units = 320,
      last = 0,
      clock = 0,
      action = 1.15
    const visible = () => inView && !document.hidden && !frozen.current
    const run = () => {
      if (!frame && visible()) frame = requestAnimationFrame(draw)
    }
    const draw = (time: number) => {
      frame = 0
      if (!visible()) return
      if (last && time - last < (model?.minInterval ?? 15)) return run()
      clock += last ? Math.min((time - last) / 1000, 0.06) : 0
      last = time
      if (clock - action >= duration) manual = false
      const still = reduced.matches && !manual
      const age = still || clock < action ? 10 : (clock - action) % period
      actor.pose(clock, age)
      model ??= puppet(actor, source)
      // Resizing clears the backing store. Do it in the same frame that
      // draws the new pose, including when entering the HUD-free view.
      if (el.width !== units * 2) {
        el.width = units * 2
        el.height = units * 3
      }
      g.setTransform(el.width / 1024, 0, 0, el.height / 1536, 0, 0)
      g.clearRect(0, 0, 1024, 1536)
      model.render(g)
      g.translate(512 * (1 - framing), 1536 * (1 - framing))
      g.scale(framing, framing)
      scenes[kind](g, clock, age, actor)
      if (!el.hasAttribute('data-painted')) el.dataset.painted = ''
      if (!still) run()
      else last = 0
    }
    request.current = () => {
      if (model) actor.restart()
      manual = true
      action = clock
      run()
    }
    const visibility = () => {
      last = 0
      if (visible()) run()
      else {
        cancelAnimationFrame(frame)
        frame = 0
      }
    }
    refresh.current = visibility
    const resize = new ResizeObserver(() => {
      units = Math.max(
        1,
        Math.min(512, Math.ceil(Math.max(el.clientWidth / 2, el.clientHeight / 3) * window.devicePixelRatio)),
      )
      run()
    })
    const watch = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      visibility()
    })
    resize.observe(el)
    watch.observe(el)
    document.addEventListener('visibilitychange', visibility)
    reduced.addEventListener('change', visibility)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      watch.disconnect()
      model?.dispose()
      document.removeEventListener('visibilitychange', visibility)
      reduced.removeEventListener('change', visibility)
    }
  }, [kind, source])
  useEffect(() => {
    frozen.current = paused
    refresh.current()
  }, [paused])
  useEffect(() => {
    if (play) request.current()
  }, [play])
  return <canvas className="live-art" data-performance={kind} width={640} height={960} ref={surface} />
}
