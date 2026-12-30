import { useCallback, useRef, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { showArt, hideArt } from './loadingArt'
import type { Tab } from './hub/Kit'
import './transit.css'

const stops = {
  boot: '零时暗线',
  hall: '行动大厅',
  brief: '阵容盲选',
  match: '实战',
  training: '零点试车',
  story: '主线行动',
  heroes: '特员档案',
  dossier: '特员数据',
  draw: '特员招募',
  shop: '商城',
  stage: '主线作战',
} as const

type Stop = keyof typeof stops

// Gallery assets stay warm for one launch. Pair an illustrated entrance with
// a single trip home, even if a portrait or outfit was opened in between.
const galleries = new Set<'heroes' | 'dossier'>()
export function useHubTransition(landing: Tab) {
  const illustrateReturn = useRef(landing === 'story')
  return useCallback((to: Tab | 'dossier', change: () => void, title?: string) => {
    if (to === 'hall') {
      const cover = illustrateReturn.current
      illustrateReturn.current = false
      return cover ? loadPage(to, change) : change()
    }
    if (to === 'heroes' || to === 'dossier') {
      if (galleries.has(to)) return change()
      galleries.add(to)
    } else if (to !== 'shop' && to !== 'draw' && to !== 'story') {
      if (to !== 'skins') illustrateReturn.current = false
      return change()
    }
    illustrateReturn.current = true
    loadPage(to, change, title)
  }, [])
}

type Trip = { to: Stop; change: () => void; title?: string; before?: () => Promise<void> }
const listeners = new Set<() => void>()
let travelling = false
let onward: Trip | undefined
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
export function useTravelling() {
  return useSyncExternalStore(subscribe, () => travelling)
}
function shield(key: KeyboardEvent) {
  if (key.key === 'F11' || key.altKey || key.ctrlKey || key.metaKey) return
  key.preventDefault()
  key.stopImmediatePropagation()
}
// Measure from the first *presented* frame, not the click or the request.
// Page work spends this same budget, including automatic onward transitions.
export const minimumCoverMs = 1200
const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
const drawing = [
  '[data-preparing]',
  '.showcase canvas:not([data-look])',
  '.pawn-stage[data-pending]',
  '.coach-mask:not([data-ready])',
  '[data-live-ready]:not(:has(.live-art[data-painted]))',
].join(',')

// Oversized illustrations can overlap the viewport geometrically while
// being clipped by a carousel. Use the same visibility rule as LiveArt.
function onScreen(elements: Element[], signal: AbortSignal) {
  if (!elements.length) return frame().then(() => [] as Element[])
  return new Promise<Element[]>((resolve) => {
    const observer = new IntersectionObserver((entries) => {
      finish(entries.filter((item) => item.isIntersecting).map((item) => item.target))
    })
    const stop = () => finish([])
    function finish(visible: Element[]) {
      observer.disconnect()
      signal.removeEventListener('abort', stop)
      resolve(visible)
    }
    signal.addEventListener('abort', stop, { once: true })
    for (const el of elements) observer.observe(el)
  })
}

const assets = 'img, svg image, .face[style], .painted-icon'
function source(el: Element) {
  if (el instanceof HTMLImageElement) return el.currentSrc || el.src
  if (el instanceof SVGImageElement) return el.getAttribute('href')
  if (el instanceof HTMLElement) return el.style.backgroundImage.match(/url\("([^"]+)"\)/)?.[1]
}

async function firstPaint(panel: HTMLElement, signal: AbortSignal) {
  const decoded = new Set<string>()
  panel.dataset.phase = 'assets'
  const root = document.getElementById('root')!
  // Decode the destination's visible art, including CSS portrait crops and
  // SVG pieces. Wait until the layout has remained ready for two frames.
  for (let stable = 0; stable < 2 && !signal.aborted;) {
    const needsDecode = Array.from(root.querySelectorAll(assets)).filter((el) => {
      const file = source(el)
      return file && !decoded.has(file)
    })
    const pending = Array.from(root.querySelectorAll(drawing))
    const visible = await onScreen([...needsDecode, ...pending], signal)
    if (signal.aborted) return
    const images: Promise<void>[] = []
    for (const el of visible) {
      const file = source(el)
      if (!file || decoded.has(file)) continue
      decoded.add(file)
      if (el instanceof HTMLImageElement) images.push(el.decode())
      else {
        const preload = new Image()
        preload.src = file
        images.push(preload.decode())
      }
    }
    await Promise.allSettled([...images, document.fonts.ready])
    if (signal.aborted) return
    if (panel.dataset.phase !== 'paint') panel.dataset.phase = 'paint'
    const waiting = visible.some((el) => pending.includes(el))
    stable = images.length || waiting ? 0 : stable + 1
  }
}

async function travel(panel: HTMLElement, trip: Trip) {
  const root = document.getElementById('root')!
  travelling = true
  root.setAttribute('aria-busy', 'true')
  window.addEventListener('keydown', shield, true)
  const stop = panel.querySelector('.loading-stop strong')!
  const caption = panel.querySelector('.loading-stop span')!
  try {
    panel.dataset.phase = 'prepare'
    panel.classList.remove('depart')
    panel.dataset.cover = 'pending'
    panel.hidden = false
    caption.textContent = '正在载入'
    panel.dataset.route = trip.to
    stop.textContent = trip.title || stops[trip.to]
    await showArt(panel)
    panel.dataset.cover = 'ready'
    await frame()
    await frame()
    const earliestExit = performance.now() + minimumCoverMs
    for (;;) {
      const { change, before } = trip
      await before?.()
      flushSync(() => {
        listeners.forEach((notify) => notify())
        change()
      })
      // A lost WebGL context or unavailable asset must not trap the player.
      let timeout = 0
      const controller = new AbortController()
      try {
        await Promise.race([
          firstPaint(panel, controller.signal),
          new Promise<void>((resolve) => {
            timeout = window.setTimeout(resolve, 8000)
          }),
        ])
      } finally {
        controller.abort()
        clearTimeout(timeout)
      }
      const remaining = earliestExit - performance.now()
      if (!onward && remaining > 0)
        await new Promise<void>((resolve) => window.setTimeout(resolve, remaining))
      if (!onward) break
      trip = onward
      onward = undefined
      panel.dataset.route = trip.to
      stop.textContent = trip.title || stops[trip.to]
    }
    panel.dataset.phase = 'done'
    const rail = panel.querySelector('.loading-rail i')!
    await Promise.allSettled(rail.getAnimations().map((a) => a.finished))
    panel.classList.add('depart')
    await Promise.allSettled(panel.getAnimations().map((a) => a.finished))
  } finally {
    panel.hidden = true
    hideArt(panel)
    window.removeEventListener('keydown', shield, true)
    root.removeAttribute('aria-busy')
    travelling = false
    listeners.forEach((notify) => notify())
    if (onward) {
      const next = onward
      onward = undefined
      void travel(panel, next)
    }
  }
}

// A local deployment can finish during the transition into the draft.
// Carry its destination forward under the same cover, without a blank frame.
export function loadPage(to: Stop, change: () => void, title?: string, before?: () => Promise<void>) {
  const panel = document.getElementById('route-loading')
  if (!panel) {
    if (before) void before().then(change)
    else change()
    return
  }
  const trip = { to, change, title, before }
  if (travelling) onward = trip
  else void travel(panel, trip)
}
