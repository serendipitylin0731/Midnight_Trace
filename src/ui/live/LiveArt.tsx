import { useEffect, useRef } from 'react'
import { lantern } from './lantern'
import { orrery } from './orrery'
import type { Performance } from '../skinSeries'

const scenes = { origami: lantern, orrery }

// Keep illustration and projection at the same intrinsic ratio. CSS then
// applies the identical contain/cover crop in every view, including phones.
export function LiveArt({ kind, play, paused }: { kind: Performance; play: number; paused: boolean }) {
  const surface = useRef<HTMLCanvasElement>(null)
  const request = useRef<() => void>(() => {})
  useEffect(() => {
    const el = surface.current!
    const g = el.getContext('2d')
    if (!g) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let inView = false,
      frame = 0,
      last = 0,
      clock = 0,
      action = -18
    const run = () => {
      if (!frame && inView && !document.hidden) frame = requestAnimationFrame(draw)
    }
    const draw = (time: number) => {
      frame = 0
      if (!inView || document.hidden) return
      if (last && time - last < 15) return run()
      clock += last ? Math.min((time - last) / 1000, 0.06) : 0
      last = time
      const playing = clock - action < 3.9
      const still = (reduced.matches || paused) && !playing
      g.clearRect(0, 0, 1024, 1536)
      scenes[kind](g, still ? 0 : clock, still ? 10 : (clock - action) % 20)
      if (!still) run()
      else last = 0
    }
    request.current = () => {
      action = clock
      run()
    }
    const visibility = () => {
      last = 0
      if (inView && !document.hidden) run()
      else {
        cancelAnimationFrame(frame)
        frame = 0
      }
    }
    const resize = new ResizeObserver(() => {
      const units = Math.max(
        1,
        Math.min(512, Math.ceil(Math.max(el.clientWidth / 2, el.clientHeight / 3) * window.devicePixelRatio)),
      )
      el.width = units * 2
      el.height = units * 3
      g.scale(units / 512, units / 512)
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
      document.removeEventListener('visibilitychange', visibility)
      reduced.removeEventListener('change', visibility)
    }
  }, [paused, kind])
  useEffect(() => {
    if (play) request.current()
  }, [play])
  return <canvas className="live-art" data-performance={kind} width={640} height={960} ref={surface} />
}
