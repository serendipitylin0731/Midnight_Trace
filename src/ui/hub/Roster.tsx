import {
  memo,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { Files, ChevronLeft, ChevronRight, ChevronsUp, Layers3, LockKeyhole } from 'lucide-react'
import { organizations, roles, rankColor } from '../../game/roles'
import { Insignia, lookStyle } from '../Look'
import { pad, teamName, usePortrait } from '../shared'
import { readyUpgrade, type Heroes } from './heroes'
import { badgeCode, profiles } from './profiles'

const FileCard = memo(function FileCard({
  id,
  heroes,
  visit,
}: {
  id: string
  heroes: Heroes
  visit: (id: string) => void
}) {
  const { url, look } = usePortrait(id)
  const role = roles[id]
  const unit = heroes.units[id]
  const org = organizations[role.org]
  const can = readyUpgrade(heroes, id)
  // Position each transparent thumbnail by the eyes, with room for the shoulders.
  const width = look.width * 0.86
  const crop = {
    backgroundImage: 'url("' + url + '")',
    width: width * 100 + '%',
    left: 50 - look.focus * width + '%',
    top: 2 - look.top * 0.5 + '%',
  }
  const rank = unit ? 'Lv.' + pad(unit.level) : '未拥有'
  return (
    <button
      className={'file-card' + (unit ? '' : ' undiscovered')}
      data-hero={id}
      data-rank={role.rank}
      style={{ ...lookStyle(look), '--group': org.color } as CSSProperties}
      aria-label={[role.name, role.rank + ' 级', rank, teamName[role.side], org.name, can ? '可升级' : '']
        .filter(Boolean)
        .join(' · ')}
      onClick={() => visit(id)}
    >
      <span className="file-print" aria-hidden>
        <span className="face" data-look={look.variant ?? id} style={crop} />
      </span>
      <span className="file-side">
        <Insignia role={id} />
      </span>
      <span className="file-code" style={{ color: rankColor[role.rank] }}>
        {role.rank}
      </span>
      <span className="file-strip">
        <span className="file-rank">
          {unit ? (
            <b>{rank}</b>
          ) : (
            <b>
              <LockKeyhole />
              未拥有
            </b>
          )}
          {can && (
            <i>
              <ChevronsUp />
              可升级
            </i>
          )}
          {unit && !can && (
            <small title="同名卡">
              <Layers3 />
              {unit.copies}
            </small>
          )}
        </span>
        <span className="file-name" data-code={badgeCode(id)}>
          {role.name}
        </span>
        <span className="file-org">
          {org.name}
          <span>{profiles[id][0]}</span>
        </span>
        <span className="file-level" aria-hidden>
          {[1, 2, 3, 4, 5].map((n) => (
            <i className={n <= (unit?.level ?? 0) ? 'lit' : ''} key={n} />
          ))}
        </span>
      </span>
    </button>
  )
})

interface RosterProps {
  sortBy: string
  ids: string[]
  heroes: Heroes
  picked: string
  visit: (id: string) => void
  opened: boolean
}

export function Roster({ sortBy, ids, heroes, picked, visit, opened }: RosterProps) {
  const shelf = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; left: number; pointer: number } | null>(null)
  const moved = useRef(false)
  const wasOpen = useRef(opened)
  const filter = sortBy + ':' + ids.join(',')
  const [range, report] = useState({ start: 1, end: 0, max: 0, left: 0 })
  const dimensions = useRef({ step: 0, count: 0 })
  const previous = useRef(0)
  function measure() {
    const node = shelf.current
    const { step, count } = dimensions.current
    if (!step || !node?.clientWidth) return
    const max = Math.max(0, node.scrollWidth - node.clientWidth)
    const left = Math.max(0, Math.min(node.scrollLeft, max))
    const col = Math.round(left / step)
    const start = 1 + 2 * col
    const end = Math.min(node.firstElementChild!.childElementCount, (col + count) * 2)
    previous.current = col
    report({ start, end, left, max })
  }
  function fit() {
    const node = shelf.current!
    if (!node.clientWidth) return
    const gap = parseFloat(getComputedStyle(node.firstElementChild!).columnGap)
    const ideal = Math.min(290, Math.max(88, node.clientHeight * 0.34))
    const count = Math.max(2, Math.round((node.clientWidth + gap) / (ideal + gap)))
    const step = (node.clientWidth + gap) / count
    if (step !== dimensions.current.step || count !== dimensions.current.count) {
      dimensions.current = { step, count }
      node.style.setProperty('--columns', String(count))
      node.scrollLeft = previous.current * step
    }
    measure()
  }
  useLayoutEffect(() => {
    const node = shelf.current!
    const resize = new ResizeObserver(fit)
    resize.observe(node)
    // Native horizontal trackpads and touch panning keep their own inertia.
    const wheel = (e: WheelEvent) => {
      if (
        e.ctrlKey ||
        e.shiftKey ||
        Math.abs(e.deltaX) >= Math.abs(e.deltaY) ||
        node.scrollWidth <= node.clientWidth
      )
        return
      e.preventDefault()
      node.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 22 : e.deltaMode === 2 ? node.clientWidth : 1)
    }
    node.addEventListener('wheel', wheel, { passive: false })
    return () => {
      node.removeEventListener('wheel', wheel)
      resize.disconnect()
    }
  }, [])
  useLayoutEffect(() => {
    const node = shelf.current!
    if (!opened) {
      fit()
      if (wasOpen.current) {
        const tile =
          node.querySelector<HTMLButtonElement>('[data-hero="' + CSS.escape(picked) + '"]') ??
          node.querySelector<HTMLButtonElement>('[data-hero]')
        tile?.focus({ preventScroll: true })
        tile?.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'instant' })
      } else node.scrollLeft = 0
      measure()
    }
    wasOpen.current = opened
  }, [filter, opened, picked])
  function movePage(by: number) {
    const node = shelf.current!
    const { step, count } = dimensions.current
    if (!step) return
    const target = Math.round(node.scrollLeft / step) + by * count
    node.scrollTo({
      left: target * step,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }
  function step(e: KeyboardEvent) {
    const cards = Array.from(shelf.current!.querySelectorAll<HTMLButtonElement>('[data-hero]'))
    const i = cards.indexOf(e.target as HTMLButtonElement)
    if (i < 0) return
    const dest: Record<string, number> = {
      ArrowLeft: i - 2,
      ArrowRight: i + 2,
      ArrowUp: i - (i % 2),
      ArrowDown: i + 1 - (i % 2),
      Home: 0,
      End: cards.length - 1,
    }
    if (!Object.hasOwn(dest, e.key)) return
    e.preventDefault()
    const card = cards[Math.max(0, Math.min(cards.length - 1, dest[e.key]))]
    card.focus({ preventScroll: true })
    card.scrollIntoView({ inline: 'nearest', block: 'nearest' })
  }
  function pan(e: PointerEvent<HTMLDivElement>) {
    const start = drag.current
    if (!start || e.pointerId !== start.pointer || !e.buttons) return
    const dx = e.clientX - start.x
    if (!moved.current && Math.abs(dx) < 7) return
    const node = e.currentTarget
    if (!moved.current) {
      moved.current = true
      node.setPointerCapture(e.pointerId)
      node.dataset.dragging = 'true'
    }
    node.scrollLeft = start.left - dx
  }
  function stop(e: PointerEvent<HTMLDivElement>) {
    drag.current = null
    delete e.currentTarget.dataset.dragging
  }
  const { start, end, left, max } = range
  return (
    <>
      <div
        className="hero-shelf-scroll"
        ref={shelf}
        onScroll={measure}
        onKeyDown={step}
        onPointerDown={(e) => {
          moved.current = false
          if (e.pointerType === 'mouse' && e.button === 0)
            drag.current = { x: e.clientX, left: e.currentTarget.scrollLeft, pointer: e.pointerId }
        }}
        onPointerMove={pan}
        onPointerCancel={stop}
        onPointerUp={stop}
        onLostPointerCapture={stop}
        onClickCapture={(e) => {
          if (moved.current && e.detail) e.stopPropagation()
        }}
      >
        <div className="hero-grid" role="group" aria-label="特员列表">
          {ids.map((id) => (
            <FileCard key={id} id={id} heroes={heroes} visit={visit} />
          ))}
        </div>
      </div>
      <div className="file-nav">
        <span className="file-count">
          <Files />
          {pad(start)} – {pad(end)} <small>/ {pad(ids.length)}</small>
        </span>
        <input
          type="range"
          min="0"
          max={max || 1}
          value={Math.round(left)}
          disabled={!max}
          aria-label="浏览特员"
          aria-valuetext={'第 ' + start + ' 至 ' + end + ' 名，共 ' + ids.length + ' 名'}
          onChange={(e) => {
            shelf.current!.scrollLeft = e.target.valueAsNumber
          }}
          style={{ '--position': (max ? (left / max) * 100 : 100) + '%' } as CSSProperties}
        />
        <button onClick={() => movePage(-1)} disabled={left < 1} aria-label="上一组特员">
          <ChevronLeft />
        </button>
        <button onClick={() => movePage(1)} disabled={left >= max - 1} aria-label="下一组特员">
          <ChevronRight />
        </button>
      </div>
    </>
  )
}
