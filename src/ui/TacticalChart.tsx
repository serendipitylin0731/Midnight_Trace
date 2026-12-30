import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Crosshair, LocateFixed, MapPin, Minus, Plus, Search } from 'lucide-react'
import type { BoardMap } from '../game/types'
import { coverage, type Footprint } from '../game/intel'
import { network } from '../game/rail'
import { trackPath } from './layout'
import { bound } from './camera'
import { RouteGlyph } from './RouteIcon'
import './tactical.css'

type Pointer = { x: number; y: number }
type Camera = Pointer & { z: number }
export type Pin = { station: string; color: string; label: string }
const world = { x: 500, y: 370, z: 1 }
function frame(v: Camera) {
  const z = bound(v.z, 1, 7)
  return { z, x: bound(v.x, 500 / z, 1000 - 500 / z), y: bound(v.y, 370 / z, 740 - 370 / z) }
}
function scale(v: Camera, f: number, x = v.x, y = v.y) {
  const z = bound(v.z * f, 1, 7)
  return frame({ z, x: x + ((v.x - x) * v.z) / z, y: y + ((v.y - y) * v.z) / z })
}
function fit(map: BoardMap, stations: string[]) {
  const xs = stations.map((n) => map.stations[n][0]),
    ys = stations.map((n) => map.stations[n][1])
  const left = Math.min(...xs),
    right = Math.max(...xs),
    top = Math.min(...ys),
    bottom = Math.max(...ys)
  return frame({
    x: (left + right) / 2,
    y: (top + bottom) / 2,
    z: Math.min(3.7, 850 / (100 + right - left), 640 / (75 + bottom - top)),
  })
}
interface ChartProps {
  map: BoardMap
  exits: string[]
  meetings: string[]
  tickets?: string[]
  chances?: string[]
  options: string[]
  pins: Pin[]
  accent: string
  target: string
  pick: (name: string) => void
  area?: Footprint | null
  /** Blue rings mark legal projection centers, independently of the selected footprint. */
  scope?: ReadonlyMap<string, number>
  signals?: readonly string[]
  scanning?: boolean
  focus?: string[]
  closeUp?: string
  showCoverage?: boolean
  label?: string
}
export function TacticalChart({
  map,
  exits,
  meetings,
  tickets = [],
  chances = [],
  options,
  pins,
  accent,
  target,
  pick,
  area,
  scanning,
  scope,
  signals,
  focus,
  closeUp,
  showCoverage,
  label,
}: ChartProps) {
  const root = useRef<SVGSVGElement>(null)
  const [view, set] = useState<Camera>(() => {
    if (closeUp) {
      const [x, y] = map.stations[closeUp]
      return frame({ x, y, z: 6.6 })
    }
    return focus?.length ? fit(map, focus) : world
  })
  const [viewport, setViewport] = useState({ width: 0, height: 0 })
  const fitScale = Math.min(viewport.width / 1000, viewport.height / 740) || 1
  const pixel = Math.max(0.2, fitScale)
  useEffect(() => {
    const box = root.current!
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width && height) setViewport({ width, height })
    })
    observer.observe(box)
    return () => observer.disconnect()
  }, [])
  const [hover, setHover] = useState('')
  const [query, search] = useState('')
  const [browsing, browse] = useState(false)
  const active = useRef(new Map<number, Pointer>())
  const dragged = useRef(false)
  const origin = useRef({ x: 0, y: 0 })
  const hit = hover || target
  const center = map.stations[target]
  function jump(n: string) {
    const [x, y] = map.stations[n]
    set(frame({ x, y, z: Math.max(2.5, view.z) }))
    setHover('')
    pick(n)
    search('')
    browse(false)
  }
  const graph = network(map)
  const all = useMemo(() => Object.keys(map.stations), [map])
  // The side pane can switch the selected seat or open an older footprint
  // even while this map is zoomed in and panned to another district.
  useEffect(() => {
    if (!center) return
    const [x, y] = center
    set((v) => (Math.abs(x - v.x) * v.z > 480 || Math.abs(y - v.y) * v.z > 350 ? frame({ x, y, z: v.z }) : v))
  }, [center])
  // A row of nearby stops is sufficient to test a label for collisions.
  const stripes = useMemo(() => {
    const rows = new Map<number, number[][]>()
    for (const n of options) {
      const [x, y] = map.stations[n]
      const index = Math.floor(y / 24)
      if (!rows.has(index)) rows.set(index, [])
      rows.get(index)!.push([x, y])
    }
    return rows
  }, [options, map])
  const selected = new Set(options)
  const zone = area ? coverage(map, area) : []
  const path =
    area?.kind === 'line'
      ? trackPath(zone.map((n) => ({ x: map.stations[n][0], y: map.stations[n][1] })))
      : ''
  // Switching centers must reveal both ends of the selected section even
  // when a previous preview was zoomed in. Panning afterward stays manual.
  const spanKey = path && area?.line + '|' + area?.center + '|' + area?.radius
  useEffect(() => {
    if (spanKey && zone.length > 1) set(fit(map, zone))
  }, [map, spanKey])
  const inZone = new Set(zone)
  const z = view.z
  const size = Math.max(1 / Math.sqrt(z), Math.min(1.65, 0.78 / pixel / z))
  const textUnit = Math.min(2.35, Math.max(0.75 / pixel / z, Math.min(1.14 / pixel / z, 1 / Math.sqrt(z))))
  const showNames = z > 2.4 || (!scanning && z > 1.4)
  // SVG preserves the aspect ratio, so a wide pane shows more than its
  // nominal viewBox. Leave an extra row for marker halos near the edges.
  const within = useMemo(() => {
    if (z <= 1.2) return all
    const rx = (viewport.width ? viewport.width / (2 * fitScale) : 1000) / z + 24 * size
    const ry = (viewport.height ? viewport.height / (2 * fitScale) : 740) / z + 24 * size
    return all.filter((name) => {
      const [x, y] = map.stations[name]
      return Math.abs(x - view.x) <= rx && Math.abs(y - view.y) <= ry
    })
  }, [map, all, view, size, z, fitScale, viewport])
  const marks = new Set([...exits, ...meetings, ...tickets])
  const filter = query.trim().toLowerCase()
  const found = filter
    ? options
        .filter(
          (n) =>
            n.toLowerCase().includes(filter) ||
            graph.lines.get(n)?.some((l) => l.id.toLowerCase() === filter),
        )
        .sort((a, b) => Number(b.toLowerCase() === filter) - Number(a.toLowerCase() === filter))
        .slice(0, 24)
    : browsing
      ? options
      : []
  const paths = useMemo(
    () =>
      map.lines.map((l) => {
        const xy = l.stops.map((n) => ({ x: map.stations[n][0], y: map.stations[n][1] }))
        return <path key={l.id} d={trackPath(xy, l.loop)} stroke={l.color} />
      }),
    [map],
  )
  const coordinate = (x: number, y: number) => {
    const m = root.current?.getScreenCTM()
    return m ? new DOMPoint(x, y).matrixTransform(m.inverse()) : new DOMPoint(x, y)
  }
  useEffect(() => {
    const svg = root.current!
    function wheel(e: WheelEvent) {
      e.preventDefault()
      const at = coordinate(e.clientX, e.clientY)
      set((v) => scale(v, Math.exp(-e.deltaY * 0.0016), at.x, at.y))
    }
    svg.addEventListener('wheel', wheel, { passive: false })
    return () => svg.removeEventListener('wheel', wheel)
  }, [])
  function near(x: number, y: number, stations: string[]) {
    const point = coordinate(x, y)
    let best = '',
      d = 19 / Math.max(0.2, root.current?.getScreenCTM()?.a ?? 1)
    for (const n of stations) {
      const [a, b] = map.stations[n],
        gap = Math.hypot(a - point.x, b - point.y)
      if (gap < d) {
        best = n
        d = gap
      }
    }
    return best
  }
  function overlapsStation(x: number, y: number, w: number) {
    const radius = 6 * size + 5 * textUnit
    const row = y - 4 * textUnit
    const end = Math.floor((row + radius) / 24)
    for (let i = Math.floor((row - radius) / 24); i <= end; i++) {
      for (const [a, b] of stripes.get(i) ?? []) {
        if (Math.abs(x - a) < w / 2 + 4 * size && Math.abs(row - b) < radius) return true
      }
    }
    return false
  }
  const labels: { x: number; y: number; name: string; w: number }[] = []
  const names = new Set([
    hit,
    target,
    ...(signals ?? []),
    ...(path ? zone : []),
    ...pins.map((p) => p.station),
    ...meetings,
    ...tickets,
    ...exits,
    ...(showNames ? options : []),
  ])
  for (const n of names) {
    if (!n) continue
    const [x0, y0] = map.stations[n]
    const w = (n.length * 12 + 4) * textUnit
    const x = bound(x0, w / 2, 1000 - w / 2)
    const marker =
      target === n
        ? 17
        : (path && inZone.has(n)) || pins.some((p) => p.station === n)
          ? 12
          : marks.has(n)
            ? 10
            : 7
    const below = y0 + marker * size + 13 * textUnit,
      above = y0 - marker * size - 5 * textUnit
    const order = y0 > 700 ? [above, below] : [below, above]
    const tries = path && inZone.has(n) ? order : [order[0]]
    for (const y of tries) {
      if (n !== target && n !== hit && overlapsStation(x, y, w)) continue
      if (
        labels.some(
          (t) => Math.abs(t.y - y) < 16 * textUnit && Math.abs(t.x - x) < (w + t.w) / 2 + 6 * textUnit,
        )
      )
        continue
      labels.push({ x, y, w, name: n })
      break
    }
  }
  return (
    <div className="tactical-chart" data-selected={target}>
      <svg
        ref={root}
        viewBox={[view.x - 500 / z, view.y - 370 / z, 1000 / z, 740 / z].join(' ')}
        className="chart-world"
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return
          const stop = (e.target as Element).getAttribute('data-chart-stop')
          if (!stop || !selected.has(stop)) return
          e.preventDefault()
          pick(stop)
        }}
        aria-label={label ?? (scanning ? '选择扫描中心' : '选择本方出生站')}
        onPointerDown={(e) => {
          browse(false)
          if (!active.current.size) {
            dragged.current = false
            origin.current = { x: e.clientX, y: e.clientY }
          } else dragged.current = true
          active.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          const last = active.current.get(e.pointerId)
          if (!last) {
            if (e.pointerType === 'mouse') setHover(near(e.clientX, e.clientY, all))
            return
          }
          const now = { x: e.clientX, y: e.clientY }
          const other = [...active.current.values()].find((p) => p !== last)
          active.current.set(e.pointerId, now)
          if (!dragged.current && Math.hypot(now.x - origin.current.x, now.y - origin.current.y) < 5) return
          dragged.current = true
          setHover('')
          const a = coordinate(last.x, last.y),
            b = coordinate(now.x, now.y)
          const k = other ? 2 : 1
          const delta = other
            ? Math.hypot(now.x - other.x, now.y - other.y) /
              Math.max(1, Math.hypot(last.x - other.x, last.y - other.y))
            : 1
          const anchor = other ? coordinate((other.x + now.x) / 2, (other.y + now.y) / 2) : b
          set((v) =>
            scale({ x: v.x + (a.x - b.x) / k, y: v.y + (a.y - b.y) / k, z: v.z }, delta, anchor.x, anchor.y),
          )
        }}
        onPointerUp={(e) => {
          active.current.delete(e.pointerId)
          if (dragged.current) return
          const stop = document.elementFromPoint(e.clientX, e.clientY)?.getAttribute('data-chart-stop')
          if (!scanning && stop && !selected.has(stop)) return
          const n = stop && selected.has(stop) ? stop : near(e.clientX, e.clientY, options)
          if (n) {
            pick(n)
            setHover('')
            search('')
          }
        }}
        onPointerLeave={() => setHover('')}
        onPointerCancel={(e) => active.current.delete(e.pointerId)}
        onLostPointerCapture={(e) => active.current.delete(e.pointerId)}
      >
        <g strokeWidth={5 * size} opacity=".43" fill="none" strokeLinejoin="round">
          {paths}
        </g>
        {area?.kind === 'line' && zone.length > 1 && (
          <g
            className="listen-preview"
            fill="none"
            stroke={accent}
            strokeLinecap="round"
            strokeLinejoin="round"
            pointerEvents="none"
          >
            <path strokeWidth={13 * size} opacity=".32" d={path} />
            <path strokeWidth={4 * size} d={path} />
            {[zone[0], zone.at(-1)!].map((n) => (
              <circle
                key={n}
                cx={map.stations[n][0]}
                cy={map.stations[n][1]}
                r={10 * size}
                strokeWidth={2.5 * size}
              />
            ))}
          </g>
        )}
        {area && area.kind !== 'line' && (
          <g
            className="sweep-preview"
            transform={'translate(' + map.stations[area.center].slice(0, 2).join(' ') + ')'}
          >
            <circle r={area.radius} fill={accent} fillOpacity=".14" stroke={accent} strokeWidth={2 * size} />
            <circle
              r={area.radius * 0.62}
              stroke={accent}
              strokeDasharray="4 5"
              strokeOpacity=".55"
              fill="none"
              strokeWidth={size}
            />
            <path
              d={
                'M0 0 L0 -' +
                area.radius +
                ' A' +
                area.radius +
                ' ' +
                area.radius +
                ' 0 0 1 ' +
                area.radius * 0.7 +
                ' -' +
                area.radius * 0.714 +
                'Z'
              }
              fill={accent}
              opacity=".17"
            />
          </g>
        )}
        {within.map((n) => {
          const [x, y] = map.stations[n],
            highlight = selected.has(n) && !scanning,
            inside = inZone.has(n),
            allowed = scope?.has(n),
            signal = signals?.includes(n)
          return (
            <g key={n} transform={'translate(' + x + ' ' + y + ') scale(' + size + ')'}>
              {allowed && (
                <circle
                  r={inside ? 11.7 : 8.5}
                  stroke="#76baff"
                  strokeWidth="1.85"
                  strokeOpacity=".94"
                  fill="#298ef4"
                  fillOpacity=".17"
                />
              )}
              <circle
                data-chart-stop={n}
                data-candidate={highlight || undefined}
                r={highlight ? 6 : inside ? 5 : 2.55}
                fill={inside || highlight ? accent : chances.includes(n) ? '#bd8cff' : '#72869e'}
                stroke="#07111d"
                strokeWidth="1.5"
              />
              {marks.has(n) && (
                <g transform="scale(.55)" pointerEvents="none">
                  <RouteGlyph
                    kind={exits.includes(n) ? 'exit' : meetings.includes(n) ? 'meeting' : 'stamp'}
                  />
                </g>
              )}
              {(inside || target === n) && (
                <circle
                  r={target === n ? 13 : 9}
                  fill="none"
                  stroke={scope && !allowed && target === n ? '#ff8592' : accent}
                  strokeWidth="1.8"
                />
              )}
              {signal && (
                <g transform="translate(7 -8)">
                  <circle r="6.6" fill="#ffb551" stroke="#452106" strokeWidth="1.35" />
                  <text textAnchor="middle" fill="#241507" y="3.6" fontWeight="900" fontSize="11">
                    !
                  </text>
                </g>
              )}
            </g>
          )
        })}
        {center && (
          <circle
            cx={center[0]}
            cy={center[1]}
            r={16 * size}
            fill="none"
            stroke={scope && !scope.has(target) ? '#ff8592' : '#ffefb8'}
            strokeDasharray="4 2"
            strokeWidth={2 * size}
          />
        )}
        {labels.map(({ x, y, name }) => (
          <text
            key={name}
            data-chart-label={name}
            x={x}
            y={y}
            stroke="#071422"
            strokeWidth={4 * textUnit}
            paintOrder="stroke"
            textAnchor="middle"
            fontSize={12 * textUnit}
            fontWeight="bold"
            fill={target === name || (path && inZone.has(name)) ? accent : '#cdddee'}
          >
            {name}
          </text>
        ))}
        {pins.map(({ station, color, label }, i) => (
          <g
            key={i}
            transform={'translate(' + map.stations[station].slice(0, 2).join(' ') + ') scale(' + size + ')'}
          >
            <circle r="10" fill="#0c1725" stroke={color} strokeWidth="2.4" />
            <text textAnchor="middle" y="4.1" fontSize="11" fontWeight="900" fill={color}>
              {label}
            </text>
          </g>
        ))}
      </svg>
      <div
        className="chart-search"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) browse(false)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && (query || browsing)) {
            e.preventDefault()
            e.stopPropagation()
            search('')
            browse(false)
          }
        }}
      >
        <label>
          <Search size={15} />
          <input
            value={query}
            placeholder={scanning ? '站名或线路编号' : '站名或线路'}
            aria-label="查找站点"
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && found.length && !e.nativeEvent.isComposing) jump(found[0])
            }}
          />
        </label>
        {!scanning && (
          <button
            className="chart-candidates"
            aria-label="本局候选站"
            aria-expanded={!!filter || browsing}
            onClick={() => {
              search('')
              browse(!browsing && !filter)
            }}
          >
            候选 {options.length} <ChevronDown size={13} />
          </button>
        )}
        {(filter || browsing) && (
          <div>
            {found.map((n) => (
              <button key={n} onPointerDown={(e) => e.preventDefault()} onClick={() => jump(n)}>
                {n}
                <small>
                  {!scanning && pins.some((p) => p.station === n) && '已选 · '}
                  {scope && (scope.has(n) ? scope.get(n) + ' 站 · ' : '超距 · ')}
                  {graph.lines
                    .get(n)
                    ?.map((l) => l.id)
                    .join(' · ')}
                </small>
              </button>
            ))}
            {!found.length && <span>没有可选的匹配站点</span>}
          </div>
        )}
      </div>
      <div className="chart-tools">
        <button aria-label="定位选择" onClick={() => (center ? jump(target) : set(world))}>
          <MapPin size={17} />
        </button>
        <button aria-label="放大地图" onClick={() => set(scale(view, 1.45))}>
          <Plus size={18} />
        </button>
        <button aria-label="缩小地图" onClick={() => set(scale(view, 1 / 1.45))}>
          <Minus size={18} />
        </button>
        <button aria-label="查看全网" onClick={() => set(world)}>
          <LocateFixed size={17} />
        </button>
      </div>
      <div className="chart-readout">
        <Crosshair size={14} />
        {hit || '拖动平移 · 滚轮或双指缩放'}
        {hit &&
          ' · ' +
            graph.lines
              .get(hit)
              ?.map((l) => l.id)
              .join('/')}{' '}
        {scope && hit && (scope.has(hit) ? ' · 相距 ' + scope.get(hit) + ' 站' : ' · 超出投放范围')}
        {signals?.includes(hit) && ' · 有信号'}
        {showCoverage && area && ' · 覆盖 ' + zone.length + ' 站'}
      </div>
    </div>
  )
}
