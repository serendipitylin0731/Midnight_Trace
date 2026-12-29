import { memo, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { Focus, Plus, Minus, Route } from 'lucide-react'
import { lineName } from '../maps/catalog'
import type { BoardMap } from '../game/types'
import { City } from './City'
import { clamp, initial, scaled } from './camera'
import { trackPath } from './layout'

type NetworkProps = { map: BoardMap; miniature?: boolean }
const Diagram = memo(function Diagram({ map, miniature, focus }: NetworkProps & { focus?: string }) {
  const { tracks, frame } = useMemo(() => {
    const xy = Object.values(map.stations)
    const xs = xy.map((p) => p[0]),
      ys = xy.map((p) => p[1])
    const l = Math.min(...xs),
      t = Math.min(...ys)
    const frame = [l - 24, t - 24, Math.max(...xs) - l + 48, Math.max(...ys) - t + 48].join(' ')
    const tracks = map.lines.map((l) => {
      const points = l.stops.map((n) => ({ x: map.stations[n][0], y: map.stations[n][1] }))
      return { line: l, points, path: trackPath(points, l.loop) }
    })
    return { tracks, frame }
  }, [map])
  return (
    <svg viewBox={frame} role="img" aria-label={map.title + ' · ' + map.lines.length + ' 条线路'}>
      {miniature && <City w={1000} h={740} traffic={false} weather={false} map={map} frozen miniature />}
      {miniature && (
        <g
          stroke="#030e20"
          strokeWidth="8"
          fill="none"
          strokeLinejoin="round"
          opacity={focus ? 0.4 : 0.66}
          transform="translate(0 2)"
        >
          {tracks.map(({ line: l, path }) => (
            <path key={l.id} d={path} />
          ))}
        </g>
      )}
      {tracks.map(({ line: l, points, path }) => {
        const chosen = focus === l.id
        return (
          <g key={l.id} data-track={l.id} opacity={!focus || chosen ? 1 : 0.14}>
            <path
              fill="none"
              stroke={l.color}
              strokeWidth={chosen ? 7 : miniature ? 4 : 5}
              strokeLinecap="round"
              d={path}
            />
            {points.map(({ x, y }, i) => {
              const end = i === 0 || i === points.length - 1
              return (
                <circle
                  key={i}
                  cx={x}
                  cy={y}
                  r={chosen ? 5.5 : end ? 5 : miniature ? 2.2 : 2.6}
                  fill={chosen || end ? '#edfaff' : '#081624'}
                  stroke={l.color}
                  strokeWidth={1.6}
                >
                  {miniature && <title>{l.stops[i]}</title>}
                </circle>
              )
            })}
          </g>
        )
      })}
    </svg>
  )
})

// Pan the static miniature without repainting all station and building paths.
function Lens({ children }: { children: ReactNode }) {
  const [view, frame] = useState(initial)
  const surface = useRef<HTMLDivElement>(null)
  const touch = useRef(new Map<number, { x: number; y: number }>())
  function zoom(rate: number, x = 0, y = 0) {
    const box = surface.current!
    frame((v) => scaled(v, rate, x, y, box.clientWidth, box.clientHeight, 4))
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const fingers = touch.current,
      previous = fingers.get(e.pointerId)
    if (!previous) return
    const box = e.currentTarget.getBoundingClientRect()
    const { x, y } = previous,
      dx = e.clientX - x,
      dy = e.clientY - y
    const other = Array.from(fingers).find(([id]) => id !== e.pointerId)?.[1]
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (other) {
      const before = Math.max(1, Math.hypot(other.x - x, other.y - y))
      const after = Math.hypot(other.x - e.clientX, other.y - e.clientY)
      zoom(after / before, other.x - box.x - box.width / 2, other.y - box.y - box.height / 2)
    } else frame((v) => clamp({ ...v, x: v.x + dx, y: v.y + dy }, box.width, box.height))
  }
  function stop(e: PointerEvent<HTMLDivElement>) {
    touch.current.delete(e.pointerId)
  }
  return (
    <>
      <div
        ref={surface}
        className="rail-lens"
        data-magnified={view.z > 1}
        onPointerDown={(e) => {
          if (e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          touch.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        }}
        onPointerMove={move}
        onPointerUp={stop}
        onPointerCancel={stop}
        onLostPointerCapture={stop}
        onWheel={(e) => {
          const b = e.currentTarget.getBoundingClientRect()
          zoom(Math.exp(-e.deltaY * 0.0017), e.clientX - b.x - b.width / 2, e.clientY - b.y - b.height / 2)
        }}
      >
        <div style={{ transform: 'translate3d(' + view.x + 'px,' + view.y + 'px,0) scale(' + view.z + ')' }}>
          {children}
        </div>
      </div>
      <div className="lens-tools">
        <button aria-label="放大线路" disabled={view.z >= 4} onClick={() => zoom(1.5)}>
          <Plus />
        </button>
        <button aria-label="缩小线路" disabled={view.z <= 1} onClick={() => zoom(1 / 1.5)}>
          <Minus />
        </button>
        <button aria-label="线路全景" onClick={() => frame(initial)}>
          <Focus />
        </button>
      </div>
    </>
  )
}

export function NetworkChart({ map, miniature }: NetworkProps) {
  const [focus, select] = useState<string>()
  const chosen = map.lines.find((l) => l.id === focus)
  const art = <Diagram map={map} focus={focus} miniature={miniature} />
  return (
    <div className="network-display">
      {miniature ? <Lens>{art}</Lens> : art}
      <div className="line-legend" aria-label="线路索引">
        {miniature && (
          <button aria-pressed={!focus} className="all-tracks" onClick={() => select(undefined)}>
            <Route />
            全部线路
          </button>
        )}
        {map.lines.map((l) => (
          <button
            key={l.id}
            data-line={l.id}
            aria-pressed={l.id === focus}
            onClick={() => select(focus === l.id ? undefined : l.id)}
            title={l.stops[0] + ' — ' + l.stops.at(-1)}
          >
            <i style={{ background: l.color }} />
            {lineName(l.id, map)}
          </button>
        ))}
      </div>
      {miniature && chosen && (
        <div className="line-journey" aria-live="polite">
          <b style={{ borderColor: chosen.color }}>{lineName(chosen.id, map)}</b>
          <span>
            {chosen.stops[0]} {chosen.loop ? '环行' : '→ ' + chosen.stops.at(-1)}
          </span>
          <small>{chosen.stops.length} 站</small>
        </div>
      )}
    </div>
  )
}
