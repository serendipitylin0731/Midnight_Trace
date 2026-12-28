import { useCallback, useLayoutEffect, useRef, useState, type SetStateAction } from 'react'
export type View = { x: number; y: number; z: number }
export const initial: View = { x: 0, y: 0, z: 1 }
export const bound = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
export function clamp(v: View, w: number, h: number) {
  const dx = (w * (v.z - 1)) / 2,
    dy = (h * (v.z - 1)) / 2
  return { ...v, x: bound(v.x, -dx, dx), y: bound(v.y, -dy, dy) }
}
export function scaled(old: View, by: number, cx: number, cy: number, w: number, h: number, maxZoom: number) {
  const z = bound(old.z * by, 1, maxZoom)
  return clamp({ z, x: cx + ((old.x - cx) * z) / old.z, y: cy + ((old.y - cy) * z) / old.z }, w, h)
}
export function relative(old: View, next: View) {
  const z = next.z / old.z
  return { x: next.x - old.x * z, y: next.y - old.y * z, z }
}
export function windowRect(view: View, w: number, h: number) {
  return {
    x: 500 - ((w / 2 + view.x) * 1000) / w / view.z,
    y: 370 - ((h / 2 + view.y) * 740) / h / view.z,
    width: 1000 / view.z,
    height: 740 / view.z,
  }
}
export const margin = { x: 324, y: 208 }
const transform = (d: View) => 'translate3d(' + d.x + 'px,' + d.y + 'px,0) scale(' + d.z + ')'

// Draw the new projection once. Its inverse transform starts at the old
// framing and eases to identity on the compositor. A long jump starts part
// way along this line so no frame can expose the edge of the rendered map.
export function cameraTransition(from: View, to: View, w: number, h: number) {
  const delta = relative(to, from)
  const extent = Math.hypot(delta.x, delta.y) + Math.max(w, h) * Math.abs(1 - delta.z) * 0.5
  if (extent < 2 || w <= 0 || h <= 0) return null
  const limit = (span: number, extra: number, shift: number) => {
    const gap = extra - 36
    const take = Math.abs(shift) + (1 - delta.z) * (span / 2 + gap)
    return take > gap ? gap / take : 1
  }
  const t = Math.min(
    1,
    0.46 / Math.abs(delta.z - 1),
    290 / Math.hypot(delta.x, delta.y),
    limit(w, margin.x, delta.x),
    limit(h, margin.y, delta.y),
  )
  return {
    start: { x: delta.x * t, y: delta.y * t, z: 1 + (delta.z - 1) * t },
    duration: Math.round(bound(128 + Math.sqrt(extent * t) * 7, 140, 280)),
  }
}

// Camera gestures move the existing composited scene. Defer label packing,
// route generation and camera projection until release or the overscan runs
// out. React keeps the committed position; the pointer reads the latest one.
export type PaneSize = { w: number; h: number }
export function useCamera(w: number, h: number, start?: () => View) {
  const [view, render] = useState(start ?? initial)
  const surface = useRef<HTMLDivElement>(null)
  const mini = useRef<SVGRectElement>(null)
  const rendered = useRef(view)
  const current = useRef(view)
  const timer = useRef<number>(0)
  const flight = useRef<Animation | null>(null)
  const origin = useRef<View | null>(null)
  const stopAnimation = useCallback(() => {
    flight.current?.cancel()
    flight.current = null
    origin.current = null
  }, [])
  const repaint = useCallback(
    (target: View) => {
      const pane = surface.current
      if (!pane) return
      if (!pane.classList.contains('moving')) {
        pane.classList.add('moving')
        pane.querySelector<SVGSVGElement>('svg.map')?.pauseAnimations()
      }
      const d = relative(rendered.current, target)
      pane.style.transform = transform(d)
      if (mini.current)
        for (const [k, v] of Object.entries(windowRect(target, w, h))) mini.current.setAttribute(k, String(v))
    },
    [w, h],
  )
  const finish = useCallback(() => {
    window.clearTimeout(timer.current)
    if (rendered.current === current.current && surface.current?.classList.contains('moving'))
      current.current = { ...current.current }
    if (rendered.current !== current.current) render(current.current)
  }, [])
  const setView = useCallback(
    (action: SetStateAction<View>) => {
      stopAnimation()
      current.current = typeof action === 'function' ? action(current.current) : action
      finish()
    },
    [finish, stopAnimation],
  )
  const fly = useCallback(
    (action: SetStateAction<View>) => {
      const old = current.current
      const next = typeof action === 'function' ? action(old) : action
      if (old === next) return
      const pane = surface.current
      let start = old
      // Repeated taps on + or – build on the intended scale while starting
      // the next motion from the actual on-screen position.
      if (pane && flight.current?.playState === 'running') {
        const m = new DOMMatrixReadOnly(window.getComputedStyle(pane).transform)
        start = { x: old.x * m.a + m.e, y: old.y * m.a + m.f, z: old.z * m.a }
      }
      stopAnimation()
      origin.current = start
      current.current = next
      finish()
    },
    [finish, stopAnimation],
  )
  const preview = useCallback(
    (next: View, wheel = false) => {
      stopAnimation()
      window.clearTimeout(timer.current)
      if (!surface.current) return
      current.current = next
      repaint(next)
      const d = relative(rendered.current, next)
      const covered = (size: number, extra: number, shift: number) =>
        Math.abs(shift) + size / 2 <= (size / 2 + extra - 36) * d.z
      if (!covered(w, margin.x, d.x) || !covered(h, margin.y, d.y) || d.z > 1.94) render(next)
      if (wheel) timer.current = window.setTimeout(finish, 114)
    },
    [w, h, repaint, finish, stopAnimation],
  )
  useLayoutEffect(() => {
    rendered.current = view
    const pane = surface.current
    if (!pane) return
    if (pane.classList.contains('moving')) {
      if (current.current !== view) {
        repaint(current.current)
        return
      }
      pane.style.removeProperty('transform')
      pane.classList.remove('moving')
      pane.querySelector<SVGSVGElement>('svg.map')?.unpauseAnimations()
    }
    if (!origin.current || current.current !== view) return
    const path = cameraTransition(origin.current, view, w, h)
    origin.current = null
    if (!path || !pane.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const animation = pane.animate(
      [{ transform: transform(path.start) }, { transform: transform(initial) }],
      { duration: path.duration, easing: 'cubic-bezier(0.2,0.72,0.28,1)' },
    )
    flight.current = animation
    animation.onfinish = () => {
      if (animation === flight.current) flight.current = null
    }
  }, [view, repaint, w, h])
  useLayoutEffect(
    () => () => {
      window.clearTimeout(timer.current)
      stopAnimation()
    },
    [stopAnimation],
  )
  return { view, setView, fly, surface, current, mini, preview, finish }
}

export function frameStops(points: { x: number; y: number }[], w: number, h: number, maxZoom: number) {
  if (!points.length || !w || !h) return initial
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y)
  const west = Math.min(...xs),
    east = Math.max(...xs),
    north = Math.min(...ys),
    south = Math.max(...ys)
  const z = bound(
    Math.min((w * 0.78) / Math.max(1, east - west), (h * 0.72) / Math.max(1, south - north)),
    1,
    maxZoom,
  )
  return clamp({ z, x: ((w - west - east) * z) / 2, y: ((h - north - south) * z) / 2 }, w, h)
}
