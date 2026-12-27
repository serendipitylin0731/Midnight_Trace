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

// Camera gestures move the existing composited scene. Defer label packing,
// route generation and camera projection until release or the overscan runs
// out. React keeps the committed position; the pointer reads the latest one.
export function useCamera(w: number, h: number) {
  const [view, render] = useState(initial)
  const surface = useRef<HTMLDivElement>(null)
  const mini = useRef<SVGRectElement>(null)
  const rendered = useRef(view)
  const current = useRef(view)
  const timer = useRef<number>(0)
  const repaint = useCallback(
    (target: View) => {
      const pane = surface.current
      if (!pane) return
      if (!pane.classList.contains('moving')) {
        pane.classList.add('moving')
        pane.querySelector<SVGSVGElement>('svg.map')?.pauseAnimations()
      }
      const d = relative(rendered.current, target)
      pane.style.transform = 'translate3d(' + d.x + 'px,' + d.y + 'px,0) scale(' + d.z + ')'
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
      current.current = typeof action === 'function' ? action(current.current) : action
      finish()
    },
    [finish],
  )
  const preview = useCallback(
    (next: View, wheel = false) => {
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
    [w, h, repaint, finish],
  )
  useLayoutEffect(() => {
    rendered.current = view
    const pane = surface.current
    if (!pane?.classList.contains('moving')) return
    if (current.current !== view) {
      repaint(current.current)
      return
    }
    pane.style.removeProperty('transform')
    pane.classList.remove('moving')
    pane.querySelector<SVGSVGElement>('svg.map')?.unpauseAnimations()
  }, [view, repaint])
  useLayoutEffect(() => () => window.clearTimeout(timer.current), [])
  return { view, setView, surface, current, mini, preview, finish }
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
