import { useLayoutEffect, useRef } from 'react'
import { RotateCcw, X } from 'lucide-react'
import { pad } from '../shared'
import type { Instruction } from './training'

type Props = {
  step: Instruction
  part: number
  index: number
  total: number
  busy: boolean
  close: () => void
  repeat: () => void
  proceed: () => void
}

function fit(x: number, min: number, max: number) {
  return Math.max(min, Math.min(max, x))
}

// Include the station name, even if the map's label solver has placed it
// above the marker. Keep unrelated stations outside the window.
function stationRadius(node: SVGElement, x: number, y: number, size: number) {
  const station = node.getAttribute('data-chart-stop')
  const label = station
    ? node.ownerSVGElement?.querySelector('[data-chart-label="' + CSS.escape(station) + '"]')
    : node.closest('[data-stop]')?.querySelector('.stop-label')
  const mark = Math.max(30, size / 2 + 6)
  if (!label) return mark
  const text = label.getBoundingClientRect()
  const dx = Math.max(Math.abs(text.left - x), Math.abs(text.right - x))
  const dy = Math.max(Math.abs(text.top - y), Math.abs(text.bottom - y))
  return fit(Math.ceil(Math.hypot(dx, dy)) + 6, mark, 60)
}

// Limit the transparent area to the real control, including when the device
// turns or an inner scroll pane reflows after a font or an image loads.
function place(node: Element, hole: HTMLDivElement, note: HTMLDivElement) {
  const box = node.getBoundingClientRect()
  const dot = node instanceof SVGElement
  const x = box.left + box.width / 2,
    y = box.top + box.height / 2
  const halfW = dot ? stationRadius(node, x, y, box.width) : box.width / 2 + 4
  const halfH = dot ? halfW : box.height / 2 + 4
  const w = innerWidth,
    h = innerHeight
  const left = Math.max(1, x - halfW),
    top = Math.max(1, y - halfH)
  const right = Math.min(w - 1, x + halfW),
    bottom = Math.min(h - 1, y + halfH)
  if (box.width < 1 || box.height < 1 || left >= right || top >= bottom) return
  Object.assign(hole.style, {
    left: left + 'px',
    top: top + 'px',
    width: right - left + 'px',
    height: bottom - top + 'px',
  })
  const nw = note.offsetWidth,
    nh = note.offsetHeight
  const gap = h < 490 ? 16 : 23,
    pad = 9
  const options = [
    { side: 'left', space: left - nw, tx: left - nw - gap, ty: y - nh / 2 },
    { side: 'right', space: w - right - nw, tx: right + gap, ty: y - nh / 2 },
    { side: 'above', space: top - nh, tx: x - nw / 2, ty: top - nh - gap },
    { side: 'below', space: h - bottom - nh, tx: x - nw / 2, ty: bottom + gap },
  ]
  const best = options.find(({ space }) => space >= gap + pad) ?? options.sort((a, b) => b.space - a.space)[0]
  const nx = fit(best.tx, pad, w - nw - pad),
    ny = fit(best.ty, pad, h - nh - pad)
  note.style.left = nx + 'px'
  note.style.top = ny + 'px'
  note.dataset.side = best.side
  note.style.setProperty('--tip-x', fit(x - nx, 18, nw - 18) + 'px')
  note.style.setProperty('--tip-y', fit(y - ny, 16, nh - 16) + 'px')
  note.parentElement!.dataset.ready = 'true'
}

// The overlay has no proxy for the highlighted button. A permitted pointer or
// keyboard interaction goes directly to the live component under the window.
export function Coach({ step, part, index, total, busy, close, repeat, proceed }: Props) {
  const mask = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const latest = useRef({ close, proceed })
  useLayoutEffect(() => {
    latest.current = { close, proceed }
  })
  useLayoutEffect(() => {
    const layer = mask.current!
    const academy = layer.parentElement!
    const note = card.current!
    const hole = ring.current!
    let target: HTMLElement | SVGElement | null = null
    let active: HTMLElement | SVGElement | null = null
    let frame = 0
    let prior: string | null = null
    const resize = new ResizeObserver(reposition)
    const selected = new MutationObserver((changes) => {
      if (
        changes.some((record) => (record.target as Element).getAttribute('data-selected') === step.station)
      ) {
        selected.disconnect()
        latest.current.proceed()
      }
    })
    function reposition() {
      if (target?.isConnected) place(target, hole, note)
    }
    let start = performance.now()
    function reveal(node: Element) {
      if (node instanceof SVGElement) {
        node.closest('.board,.tactical-chart')?.scrollIntoView({ block: 'center', behavior: 'instant' })
      } else {
        node.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
      }
    }
    function mount() {
      if (!target?.isConnected) {
        if (target) resize.unobserve(target)
        target = academy.querySelector<HTMLElement | SVGElement>(step.target)
        if (!target) {
          frame = requestAnimationFrame(mount)
          return
        }
        target.dataset.coached = step.action
        active = target.closest<SVGElement>('[data-stop]') ?? target
        if (target.hasAttribute('data-chart-stop')) {
          target.setAttribute('role', 'button')
          target.setAttribute('tabindex', '0')
          target.setAttribute('aria-label', step.station!)
          selected.observe(target.closest('.tactical-chart')!, {
            attributes: true,
            attributeFilter: ['data-selected'],
          })
        }
        prior = active.getAttribute('aria-describedby')
        active.setAttribute('aria-describedby', 'coach-copy')
        active.focus({ preventScroll: true })
        reveal(target)
        resize.observe(target)
        resize.observe(note)
      }
      reposition()
      // The standard dialog enters with a short translation. ResizeObserver
      // alone can't see transforms, so track its position through that motion.
      if (performance.now() - start < 320) frame = requestAnimationFrame(mount)
    }
    function refit() {
      if (busy) return
      cancelAnimationFrame(frame)
      start = performance.now()
      if (target?.isConnected) reveal(target)
      mount()
    }
    if (!busy) mount()
    const cancel = (e: Event) => {
      if (e.cancelable) e.preventDefault()
      e.stopImmediatePropagation()
    }
    const guard = (e: Event) => {
      const hit = e.target
      if (!(hit instanceof Element)) return
      if (!busy && hit.closest('.coach-buttons button')) return
      if (target instanceof SVGElement && e instanceof PointerEvent) {
        const rect = hole.getBoundingClientRect()
        if (
          Math.hypot(e.clientX - rect.left - rect.width / 2, e.clientY - rect.top - rect.height / 2) >
          rect.width / 2
        ) {
          cancel(e)
          return
        }
      }
      if (target && target.contains(hit)) return
      if (target instanceof SVGElement && e.type === 'pointerup' && hit === target.ownerSVGElement) {
        const { clientX, clientY } = e as PointerEvent
        if (target.contains(document.elementFromPoint(clientX, clientY))) return
      }
      cancel(e)
    }
    const key = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return
      if (e.key === 'Escape') {
        cancel(e)
        latest.current.close()
        return
      }
      if (!busy && e.key === 'Tab') {
        cancel(e)
        const list = [...(active ? [active] : []), ...note.querySelectorAll<HTMLButtonElement>('button')]
        const i = list.findIndex((t) => t === document.activeElement)
        list[(i + (e.shiftKey ? -1 : 1) + list.length) % list.length]?.focus({ preventScroll: true })
        return
      }
      if (
        !busy &&
        !e.repeat &&
        (e.key === 'Enter' || e.key === ' ') &&
        (document.activeElement === active || note.contains(document.activeElement))
      )
        return
      cancel(e)
    }
    const events = [
      'click',
      'dblclick',
      'pointerdown',
      'pointermove',
      'pointerup',
      'mousedown',
      'contextmenu',
      'touchstart',
    ]
    for (const event of events) window.addEventListener(event, guard, { capture: true, passive: false })
    for (const event of ['wheel', 'touchmove'])
      window.addEventListener(event, cancel, { capture: true, passive: false })
    window.addEventListener('keydown', key, true)
    window.addEventListener('resize', refit)
    window.addEventListener('scroll', reposition, true)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      selected.disconnect()
      if (target) {
        delete target.dataset.coached
        if (target.hasAttribute('data-chart-stop')) {
          for (const attr of ['role', 'tabindex', 'aria-label']) target.removeAttribute(attr)
        }
      }
      if (prior === null) active?.removeAttribute('aria-describedby')
      else active?.setAttribute('aria-describedby', prior)
      for (const event of events) window.removeEventListener(event, guard, true)
      for (const event of ['wheel', 'touchmove']) window.removeEventListener(event, cancel, true)
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('resize', refit)
      window.removeEventListener('scroll', reposition, true)
    }
  }, [busy, step])
  return (
    <div ref={mask} className="coach-mask" hidden={busy}>
      <div ref={ring} className={'coach-hole' + (step.station ? ' round-hole' : '')} aria-hidden />
      <div className="coach-card" ref={card}>
        <div className="coach-top">
          <span>实操　0-{part + 1}</span>
          <small>
            {pad(index + 1)} / {pad(total)}
          </small>
          <div className="coach-buttons">
            <button aria-label="重新练习本节" title="重新练习本节" onClick={repeat}>
              <RotateCcw />
            </button>
            <button className="leave-lesson" aria-label="退出教学" title="退出教学" onClick={close}>
              <X />
            </button>
          </div>
        </div>
        <div id="coach-copy" role="status" aria-live="polite" aria-atomic="true">
          <strong>{step.title}</strong>
          <p>{step.detail}</p>
        </div>
        <div className="coach-progress" aria-hidden>
          <i style={{ width: ((index + 1) * 100) / total + '%' }} />
        </div>
      </div>
    </div>
  )
}
