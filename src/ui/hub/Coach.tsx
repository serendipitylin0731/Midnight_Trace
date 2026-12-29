import { useLayoutEffect, useRef, useState } from 'react'
import { RotateCcw, X, LocateFixed, ChevronRight, ChevronsDown, ChevronsUp } from 'lucide-react'
import { afterAction } from './sequence'
import { pad } from '../shared'
import { lessonMarks, type Instruction } from './training'
import { RouteIcon } from '../RouteIcon'
import { MatchSettingsButton } from '../MatchTable'

type Props = {
  summary: readonly string[]
  step: Instruction
  part: number
  index: number
  total: number
  busy: boolean
  openSettings: () => void
  inSettings: boolean
  wrongStop?: string
  close: () => void
  repeat: () => void
  proceed: () => void
}

function fit(x: number, min: number, max: number) {
  return Math.max(min, Math.min(max, x))
}

// Include the station name, even if the map's label solver has placed it
// above the marker. Keep unrelated stations outside the window.
function stationLabel(node: SVGElement) {
  const station = node.getAttribute('data-chart-stop')
  return station
    ? node.ownerSVGElement?.querySelector('[data-chart-label="' + CSS.escape(station) + '"]')
    : node.closest('[data-stop]')?.querySelector('.stop-label')
}
function stationRadius(node: SVGElement, x: number, y: number, size: number) {
  const label = stationLabel(node)
  const mark = Math.max(30, size / 2 + 6)
  if (!label) return mark
  const text = label.getBoundingClientRect()
  const dx = Math.max(Math.abs(text.left - x), Math.abs(text.right - x))
  const dy = Math.max(Math.abs(text.top - y), Math.abs(text.bottom - y))
  return fit(Math.ceil(Math.hypot(dx, dy)) + 11, mark, 70)
}

// Keep the hint clear of its control when panels reflow or the phone turns.
function place(node: Element, hole: HTMLDivElement, note: HTMLDivElement) {
  const box = node.getBoundingClientRect()
  const dot = node instanceof SVGElement
  const bounds = node.closest('.board')?.getBoundingClientRect()
  const x = box.left + box.width / 2,
    y = box.top + box.height / 2
  const offscreen =
    bounds && (x < bounds.left + 12 || y < bounds.top + 12 || x > bounds.right - 12 || y > bounds.bottom - 12)
  hole.hidden = !!offscreen
  if (offscreen) {
    note.style.left = Math.max(8, bounds!.right - note.offsetWidth - 18) + 'px'
    note.style.top = Math.max(8, bounds!.bottom - note.offsetHeight - 18) + 'px'
    note.dataset.side = 'parked'
    note.parentElement!.dataset.ready = 'true'
    return
  }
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
  // Reserve the full price panel before a scan, then the whole report.
  // Both include information far wider than the highlighted action.
  const text = (
    node.closest('.scan-commit[data-armed="true"]') ?? node.closest('.scan-receipt')?.querySelector('p')
  )?.getBoundingClientRect()
  const safeLeft = text ? Math.min(left, text.left) : left
  const safeRight = text ? Math.max(right, text.right) : right
  const options = [
    { side: 'left', space: safeLeft - nw, tx: safeLeft - nw - gap, ty: y - nh / 2 },
    { side: 'right', space: w - safeRight - nw, tx: safeRight + gap, ty: y - nh / 2 },
    // Above the receipt button is the signal count, regardless of the available height.
    { side: 'above', space: text ? -Infinity : top - nh, tx: x - nw / 2, ty: top - nh - gap },
    {
      side: 'below',
      space: h - Math.max(bottom, text?.bottom ?? 0) - nh,
      tx: x - nw / 2,
      ty: Math.max(bottom, text?.bottom ?? 0) + gap,
    },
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
export function Coach({
  summary,
  step,
  part,
  index,
  total,
  busy,
  wrongStop,
  close,
  repeat,
  proceed,
  openSettings,
  inSettings,
}: Props) {
  const [explained, begin] = useState(false)
  const [compact, fold] = useState(false)
  const intro = !explained && !index
  const mark = lessonMarks[part]
  const guidance =
    wrongStop && step.station ? '这里是' + wrongStop + '，本节请点亮起的' + step.station + '。' : step.detail
  const browse = step.action === 'route' || step.action === 'move'
  function center() {
    mask.current?.parentElement?.querySelector('.board')?.dispatchEvent(new Event('tutorial-center'))
  }
  const mask = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const latest = useRef({ close, proceed })
  useLayoutEffect(() => {
    latest.current = { close, proceed }
  })
  useLayoutEffect(() => {
    // Give the settings dialog exclusive pointer and keyboard input, then
    // restore the highlighted control without resetting the current lesson.
    if (inSettings) return
    const layer = mask.current!
    delete layer.dataset.ready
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
    let following = 0
    // Wheel and drag gestures update transforms. Zoom buttons instead use a
    // compositor animation, so follow it to its final position as well.
    function trackCamera() {
      if (following) return
      following = requestAnimationFrame(() => {
        following = 0
        reposition()
        const camera = target?.closest('.camera-layer')
        if (camera?.getAnimations().some((a) => a.playState === 'running')) trackCamera()
      })
    }
    const motion = new MutationObserver(trackCamera)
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
        const label = target instanceof SVGElement && stationLabel(target)
        if (label) resize.observe(label)
        const camera = target.closest('.camera-layer')
        const world = camera?.querySelector('svg.map > g')
        if (camera) motion.observe(camera, { attributes: true, attributeFilter: ['style', 'class'] })
        if (world) motion.observe(world, { attributes: true, attributeFilter: ['transform'] })
      }
      reposition()
    }
    function refit() {
      if (busy || !target) return
      cancelAnimationFrame(frame)
      if (target?.isConnected) reveal(target)
      mount()
    }
    const cancelStart = busy ? undefined : afterAction(academy, mount)
    const canExplore = (hit: Element) =>
      browse &&
      target &&
      hit.closest(
        'svg.map, .picked .small-tip,.board button[aria-label="放大"],.board button[aria-label="缩小"]',
      )
    const nudge = () => {
      if (!target || matchMedia('(prefers-reduced-motion: reduce)').matches) return
      hole.animate([{ filter: 'brightness(1.85)' }, { filter: 'none' }], { duration: 320 })
    }
    const cancel = (e: Event) => {
      if (e.cancelable) e.preventDefault()
      e.stopImmediatePropagation()
    }
    const guard = (e: Event) => {
      const hit = e.target
      if (!(hit instanceof Element)) return
      if (!busy && (hit.closest('.coach-card button') || canExplore(hit))) return
      if (e.type === 'wheel' || e.type === 'touchmove') {
        if (target && hit.closest('.scroll-inner,.hero-grid,.scan-controls,.loadout') && !busy) return
        return cancel(e)
      }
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
      if (target && target.contains(hit)) {
        if (e.type === 'click') begin(true)
        return
      }
      if (target instanceof SVGElement && e.type === 'pointerup' && hit === target.ownerSVGElement) {
        const { clientX, clientY } = e as PointerEvent
        if (target.contains(document.elementFromPoint(clientX, clientY))) return
      }
      if (e.type === 'pointerdown') nudge()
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
      'pointerup',
      'mousedown',
      'contextmenu',
      'touchstart',
      'wheel',
      'touchmove',
    ]
    for (const event of events) window.addEventListener(event, guard, { capture: true, passive: false })

    window.addEventListener('keydown', key, true)
    window.addEventListener('resize', refit)
    window.addEventListener('scroll', reposition, true)
    return () => {
      cancelStart?.()
      cancelAnimationFrame(frame)
      cancelAnimationFrame(following)
      resize.disconnect()
      motion.disconnect()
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
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('resize', refit)
      window.removeEventListener('scroll', reposition, true)
    }
  }, [busy, step, browse, inSettings])
  useLayoutEffect(() => {
    const layer = mask.current!
    const el = layer.parentElement!.querySelector('[data-coached]')
    if (el && !busy) place(el, ring.current!, card.current!)
  }, [intro, compact, busy, wrongStop])
  return (
    <div
      ref={mask}
      className="coach-mask"
      data-mode={intro ? 'explain' : 'play'}
      data-compact={!intro && compact}
      hidden={busy || inSettings}
    >
      <div ref={ring} className={'coach-hole' + (step.station ? ' round-hole' : '')} aria-hidden />
      <div className="coach-card" ref={card}>
        <div className="coach-top">
          <span>
            0-{part + 1}　{summary[1].split(' · ')[1]}
          </span>
          <small>
            {pad(index + 1)} / {pad(total)}
          </small>
          <div className="coach-buttons">
            {browse && (
              <button aria-label="定位教学站点" title="定位教学站点" onClick={center}>
                <LocateFixed />
              </button>
            )}
            {!intro && (
              <button aria-label={compact ? '展开提示' : '收起提示'} onClick={() => fold(!compact)}>
                {compact ? <ChevronsUp /> : <ChevronsDown />}
              </button>
            )}
            <button aria-label="重新练习本节" title="重新练习本节" onClick={repeat}>
              <RotateCcw />
            </button>
            <MatchSettingsButton open={openSettings} />
            <button className="leave-lesson" aria-label="退出教学" title="退出教学" onClick={close}>
              <X />
            </button>
          </div>
        </div>
        <div id="coach-copy" role="status" aria-live="polite" aria-atomic="true">
          <strong>
            {mark && (intro || browse) && <RouteIcon kind={mark} size={21} />}
            {intro ? summary[0] : step.title}
          </strong>
          {intro ? (
            <>
              <p>{summary[2]}</p>
              <button
                className="primary start-practice"
                onClick={() => {
                  begin(true)
                  mask.current?.parentElement
                    ?.querySelector<HTMLElement>('[data-coached]')
                    ?.focus({ preventScroll: true })
                }}
              >
                开始练习 <ChevronRight size={16} />
              </button>
            </>
          ) : (
            !compact && <p>{guidance}</p>
          )}
        </div>
        <div className="coach-progress" aria-hidden>
          <i style={{ width: ((index + 1) * 100) / total + '%' }} />
        </div>
      </div>
    </div>
  )
}
