import { pursuit } from '../game/threat'
import { Traffic } from './Traffic'
import { LineDirectory } from './LineDirectory'
import { findStops, stationCaption } from './lineIndex'
import { read, save } from './session'
import { TrainFront, CloudSun } from 'lucide-react'
import type { Clip } from './motion'
import { Arrival } from './Arrival'
import { Passages } from './Passages'
import {
  meetingGoal,
  meetingRule,
  needsStamp,
  needsMeeting,
  availableMeetings,
  willEscape,
} from '../game/operations'
import { coverage } from '../game/intel'
import { currentPatrol } from '../game/patrol'
import { PatrolMarks, PatrolBadges, PatrolHud, projectCircle } from './Patrol'
import { DispatchButton } from './Dispatch'
import { RouteGlyph, RouteIcon, routeColors, routeNames, type RouteKind } from './RouteIcon'
import { sites } from '../game/stories'
import { localSignals, nearStations, watchedBy } from '../game/sight'
import { devices, visibleDevices } from '../game/devices'
import {
  useState,
  useEffect,
  useRef,
  useMemo,
  useLayoutEffect,
  type RefObject,
  type PointerEvent as PEvent,
} from 'react'
import {
  Route,
  Search,
  Crosshair,
  Layers,
  Minus,
  Plus,
  Maximize,
  ChevronDown,
  X,
  ArrowRight,
  Eye,
  UserRound,
  ScanLine,
  ListTree,
} from 'lucide-react'
import { visiblePlayers, visibleChances } from '../game/engine'
import { roles } from '../game/roles'
import type { GameState, Player, Side, Move } from '../game/types'
import { teamColor, usePortrait, Lines, teamName } from './shared'
import { boardFrame, getLayout, overlap, pawnTags, trackPath, type Point } from './layout'
import { City, CityFront, useDistrict } from './City'
import { matchMove } from '../game/planner'
import { suggestions } from './advice'
import { Models } from './Models'
import { lineName } from '../maps/catalog'

import {
  type PaneSize,
  useCamera,
  frameStops,
  initial,
  bound,
  clamp,
  scaled,
  windowRect,
  margin,
} from './camera'

function Token({
  p,
  k,
  at,
  active,
  own,
}: {
  p: Player
  k: number
  at: Point
  active: boolean
  own: boolean
}) {
  const color = teamColor[p.side],
    r = active ? 23 : 18
  const { url, x, y, width } = usePortrait(p.role)
  return (
    <g
      pointerEvents="none"
      className="pin"
      style={{ color, transform: 'translate(' + at.x + 'px,' + at.y + 'px) scale(' + k + ')' }}
    >
      <circle r={active ? 11 : 8} fill="#0c1820" stroke={color} strokeWidth="2" />
      <circle r="4.5" fill={color} />
      {active && <circle className="wave" r="13" fill="none" stroke={color} strokeWidth="1.6" />}
      <g transform={'translate(0 ' + (-r - 11) + ')'}>
        <path d={'M-8 ' + (r - 3) + ' L0 ' + (r + 8) + ' L8 ' + (r - 3)} fill={color} />
        <circle r={r + 2} stroke={color} strokeWidth={active ? 3 : 2.3} fill="#07131b" className="pin-glow" />
        <clipPath id={'clip' + p.id}>
          <circle r={r} />
        </clipPath>
        <g clipPath={'url(#clip' + p.id + ')'}>
          <image
            href={url}
            width={r * 2 * width}
            height={r * 3 * width}
            x={-r - x * r * 2}
            y={-r - y * r * 2}
          />
        </g>
        {!active && (
          <g transform={'translate(' + (r - 3) + ' ' + (r - 4) + ')'}>
            <circle r="8.6" fill={color} stroke="#0c151e" strokeWidth="1.5" />
            <text textAnchor="middle" y="3.8" fontSize="11" fontWeight="900" fill="#091520">
              {p.id.slice(-1)}
            </text>
          </g>
        )}
        {active && own && (
          <g transform="translate(19 -17)">
            <rect
              x="-10"
              y="-9"
              width="20"
              height="17"
              rx="5"
              fill={color}
              stroke="#071821"
              strokeWidth="1.5"
            />
            <text textAnchor="middle" y="3" fontSize="11" fill="#002018" fontWeight="900">
              你
            </text>
          </g>
        )}
      </g>
    </g>
  )
}
// The station panel opens away from the active operator so a route can be
// verified against the board. Constrain the panel itself when there are many
// transfer alternatives, leaving the header and camera in place.
function stationCard(place: Point, origin: Point, w: number, h: number) {
  const gap = w < 600 ? 19 : 32,
    half = 110,
    margin = 6
  const left = bound(place.x, half + margin, w - half - margin)
  const offset = place.x < origin.x ? -(half + gap) : half + gap
  const room = w - 2 * half - margin * 2
  if (room > 0 && Math.abs(place.x + offset - w / 2) <= room / 2) {
    const height = Math.min(270, h - margin * 2)
    return {
      left: place.x + offset,
      top: bound(place.y - height * 0.24, margin, h - height - margin),
      maxHeight: height,
      transform: 'translateX(-50%)',
    }
  }
  const above = place.y > h / 2
  const edge = above ? place.y - gap : place.y + gap
  return {
    left,
    top: edge,
    maxHeight: Math.min(270, (above ? edge : h - edge) - margin),
    transform: above ? 'translate(-50%, -100%)' : 'translateX(-50%)',
  }
}
interface BoardProps {
  /** Keep a highlighted journey in frame, even when the viewport rotates. */
  framing?: string[]
  pane?: RefObject<PaneSize | undefined>
  children?: React.ReactNode
  clip: Clip | null
  suspended: boolean
  goal: string
  setGoal: (name: string) => void
  state: GameState
  side: Side
  focus: Player
  human: boolean
  moves: Move[]
  chosen: Move | null
  select: (m: Move | null) => void
  confirm: (m: Move) => void
  openRules: () => void
  dispatch: () => void
  intel: () => void
}
export function Board({
  framing,
  pane: previous,
  children,
  clip,
  suspended,
  goal,
  setGoal,
  state: s,
  side,
  focus,
  human,
  moves,
  chosen,
  select,
  confirm,
  openRules,
  dispatch,
  intel,
}: BoardProps) {
  const map = s.map,
    active = s.players[s.turn]
  const root = useRef<HTMLDivElement>(null)
  const [dim, setDim] = useState(() => {
    const size = previous?.current
    return size && framing?.length ? { ...size, measured: true } : { w: 1000, h: 740, measured: false }
  })
  const { w, h, measured } = dim
  const city = useDistrict(map, w, h, false, measured)
  const full = !!map.deployment && !map.compact
  const frame = boardFrame(map, w, h)
  const miniProjection =
    'translate(' +
    (frame.x * 1000) / w +
    ' ' +
    (frame.y * 740) / h +
    ') scale(' +
    frame.w / w +
    ' ' +
    frame.h / h +
    ')'
  const maxZoom = full ? 10 : 5
  const [fallback, setFallback] = useState(false)
  const [search, setSearch] = useState(false)
  const [query, setQuery] = useState('')
  function frameLesson(w: number, h: number) {
    if (!framing?.length) return initial
    const area = boardFrame(map, w, h)
    const points = framing.map((n) => {
      const [x, y] = map.stations[n]
      return { x: area.x + (x * area.w) / 1000, y: area.y + (y * area.h) / 740 }
    })
    return frameStops(points, w, h, Math.min(maxZoom, Math.max(3.2, 5400 / w)))
  }
  const { view, setView, fly, surface, current, mini, preview, finish } = useCamera(w, h, () =>
    measured ? frameLesson(w, h) : initial,
  )
  const [inspect, setInspect] = useState('')
  const [hover, setHover] = useState('')
  const [line, setLine] = useState('')
  const [menu, setMenu] = useState(false)
  const [directory, setDirectory] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [names, setNames] = useState(() => read('labels', true))
  const [trains, setTrains] = useState(() => read('trains', true))
  const [weather, setWeather] = useState(() => read<boolean>('weather', true) !== false)
  const drag = useRef({ x: 0, y: 0, px: 0, py: 0, moved: false, dist: 0, z: 1 })
  const pointers = useRef(new Map<number, Point>())
  const z = view.z
  const units = useMemo(() => visiblePlayers(s, side), [s, side])
  const markers = useMemo(() => {
    const lookup = new Map<string, RouteKind>()
    for (const n of s.meetings) lookup.set(n, 'meeting')
    for (const n of s.ops.checkpoints) lookup.set(n, 'stamp')
    for (const n of s.exits) lookup.set(n, 'exit')
    return lookup
  }, [s.meetings, s.ops.checkpoints, s.exits])
  const stopsToFind = useMemo(() => [...markers.keys()], [markers])
  const chances = useMemo(() => visibleChances(s, side), [s, side])
  const occupiedKey = units.map((u) => u.station).join('|')
  const chanceKey = chances.join('|')
  const stopKey = stopsToFind.join('|')
  const lit = new Set(moves.map((m) => m.to))
  const reachKey = [...lit].join('|')
  const aim = chosen?.to || goal
  const {
    positions: pos,
    labels,
    k,
    modelScale,
    interchange,
    numbers,
  } = useMemo(
    () => getLayout(map, w, h, units, chances, z, stopsToFind, line, measured, [...lit], aim),
    [map, w, h, occupiedKey, chanceKey, z, stopKey, line, measured, reachKey, aim],
  )
  const paths = useMemo(
    () =>
      map.lines.map((l) => ({
        ...l,
        d: trackPath(
          l.stops.map((n) => pos[n]),
          l.loop,
        ),
      })),
    [map, pos],
  )
  const viewPos = (p: Point) => ({
    x: w / 2 + (p.x - w / 2) * z + view.x,
    y: h / 2 + (p.y - h / 2) * z + view.y,
  })
  const screen = useMemo(
    () => Object.fromEntries(Object.entries(pos).map(([id, pt]) => [id, viewPos(pt)])),
    [view, pos, w, h],
  )
  const selectedLine = map.lines.find((l) => l.id === line)
  const hit = inspect || hover
  const tracked = goal !== focus.station ? goal : ''
  const guidance = useMemo(
    () => (tracked ? suggestions(s, focus, [tracked])[0] : undefined),
    [s, tracked, focus],
  )
  const advice = guidance?.trip
  const shift = s.ops.shift
  const nextLeg =
    advice && !guidance?.blocked
      ? moves
          .filter((m) => m.path.length > 0 && m.path.every((n, i) => n === advice.stops[i + 1]))
          .sort((a, b) => b.path.length - a.path.length || a.cost - b.cost)[0]
      : null
  const target = units.find((u) => u.station === hit)
  const place = pos[hit] && viewPos(pos[hit])
  const options = moves.filter((m) => m.to === hit && !(chosen?.via && matchMove(chosen, m)))
  if (chosen?.via && chosen.to === hit) options.unshift(chosen)
  const route = chosen ?? options[0]
  const modifier = s.settings.transfer + Number(s.ops.now?.id === 'gates')
  function zoom(by: number) {
    fly((old) => scaled(old, by, 0, 0, w, h, maxZoom))
  }
  useLayoutEffect(() => {
    const el = root.current!
    let prevW = measured ? w : 0,
      prevH = measured ? h : 0
    const measure = () => {
      const w = el.clientWidth,
        h = el.clientHeight
      if (!w || !h) return
      if (w === prevW && h === prevH) return
      if (previous) previous.current = { w, h }
      setDim({ w, h, measured: true })
      if (prevW && prevH) {
        // Keep the same station in the center when rotation changes the
        // mobile margins, which are fixed in pixels rather than map units.
        const before = boardFrame(map, prevW, prevH)
        const after = boardFrame(map, w, h)
        const cx = prevW / 2 - before.x,
          cy = prevH / 2 - before.y
        prevW = w
        prevH = h
        setView(({ x, y, z }) =>
          clamp(
            {
              x: (w / 2 - after.x - ((cx - x / z) * after.w) / before.w) * z,
              y: (h / 2 - after.y - ((cy - y / z) * after.h) / before.h) * z,
              z,
            },
            w,
            h,
          ),
        )
        return
      }
      prevW = w
      prevH = h
      if (framing?.length) {
        setView(frameLesson(w, h))
        return
      }
      const [x, y] = map.stations[focus.station]
      const area = boardFrame(map, w, h)
      const z = full ? bound(2320 / area.w, 1.84, 4.9) : map.compact ? bound(960 / area.w, 1, 3.4) : 1
      setView(
        clamp(
          { x: (w / 2 - area.x - (x * area.w) / 1000) * z, y: (h / 2 - area.y - (y * area.h) / 740) * z, z },
          w,
          h,
        ),
      )
    }
    if (!measured) measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    const el = root.current!
    function wheel(e: WheelEvent) {
      if ((e.target as Element).closest('.layer-panel,.station-pop,.trip,.veil')) return
      e.preventDefault()
      const box = el.getBoundingClientRect()
      preview(
        scaled(
          current.current,
          e.deltaY < 0 ? 1.2 : 1 / 1.2,
          e.clientX - box.left - w / 2,
          e.clientY - box.top - h / 2,
          w,
          h,
          maxZoom,
        ),
        true,
      )
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [w, h, preview, maxZoom])
  const frameKey = framing?.join('|')
  useLayoutEffect(() => {
    if (!measured || !framing?.length) return
    const pane = root.current!
    const center = () => {
      const next = frameLesson(w, h)
      setView((v) => (v.x === next.x && v.y === next.y && v.z === next.z ? v : next))
    }
    center()
    pane.addEventListener('tutorial-center', center)
    return () => pane.removeEventListener('tutorial-center', center)
  }, [frameKey, measured, w, h])
  useEffect(() => {
    // Never re-center the real camera using the initial 1000×740 placeholder.
    if (!measured) return
    setInspect('')
    setHover('')
    setLine('')
    setMenu(false)
    setShowHistory(false)
    setSearch(false)
    if (focus.station === goal || focus.captured || focus.escaped) setGoal('')
  }, [measured, s.turn, s.phase, s.usedCard])
  // Keep the user's zoom and pan when rolling or choosing an action. Only
  // follow at turn handoff, and only if the operator has left the visible area.
  useEffect(() => {
    if (measured && human && !frameKey)
      fly((v) => {
        const p = pos[focus.station]
        if (Math.abs((p.x - w / 2) * v.z + v.x) < w * 0.4 && Math.abs((p.y - h / 2) * v.z + v.y) < h * 0.37)
          return v
        return clamp({ x: (w / 2 - p.x) * v.z, y: (h / 2 - p.y) * v.z, z: v.z }, w, h)
      })
  }, [measured, s.turn])
  useEffect(() => {
    if (chosen) setInspect(chosen.to)
    else if (inspect && moves.some((m) => m.to === inspect)) setInspect('')
  }, [chosen])
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        // React can remove the popup before the next window listener runs.
        // Mark the key as handled while the board still owns it.
        if (root.current?.querySelector('.station-pop,.layer-panel')) e.preventDefault()
        setSearch(false)
        setMenu(false)
        setInspect('')
      }
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [])
  function displayLine(id: string) {
    const selected = map.lines.find((l) => l.id === id)
    setMenu(false)
    setInspect('')
    setLine(id)
    if (selected)
      fly(
        frameStops(
          selected.stops.map((n) => pos[n]),
          w,
          h,
          maxZoom,
        ),
      )
  }
  function jump(name: string) {
    const p = pos[name],
      z = Math.max(full ? 3.3 : Math.min(maxZoom, Math.max(1.65, 1250 / w)), view.z)
    fly(clamp({ x: (w / 2 - p.x) * z, y: (h / 2 - p.y) * z, z }, w, h))
    setSearch(false)
    setQuery('')
    setLine('')
    pick(name)
  }
  function locate() {
    const p = pos[focus.station],
      z = full ? Math.min(maxZoom, Math.max(2.75, 2100 / w)) : Math.min(maxZoom, Math.max(1.65, 1250 / w))
    fly(clamp({ x: (w / 2 - p.x) * z, y: (h / 2 - p.y) * z, z }, w, h))
  }
  useEffect(() => {
    if (measured && goal) {
      setInspect('')
      setLine('')
      locate()
    }
  }, [measured, goal])
  function spread() {
    const [a, b] = [...pointers.current.values()]
    return b
      ? { dist: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      : { dist: 0, x: a.x, y: a.y }
  }
  function down(e: PEvent<SVGSVGElement>) {
    if (e.button !== 0 || pointers.current.size >= 2) return
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const start = spread()
    drag.current = {
      ...start,
      px: current.current.x,
      py: current.current.y,
      moved: pointers.current.size > 1,
      z: current.current.z,
    }
    setMenu(false)
    setSearch(false)
  }
  function pan(e: PEvent<SVGSVGElement>) {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const a = drag.current,
      dx = e.clientX - a.x,
      dy = e.clientY - a.y
    if (Math.hypot(dx, dy) < 4 && !a.moved) return
    a.moved = true
    if (pointers.current.size === 2 && a.dist) {
      const fingers = spread()
      const box = root.current!.getBoundingClientRect()
      const cx = a.x - box.left - w / 2,
        cy = a.y - box.top - h / 2
      const target = bound((fingers.dist / a.dist) * a.z, 1, maxZoom)
      preview(
        clamp(
          {
            x: cx + fingers.x - a.x + ((a.px - cx) * target) / a.z,
            y: cy + fingers.y - a.y + ((a.py - cy) * target) / a.z,
            z: target,
          },
          w,
          h,
        ),
      )
    } else if (!a.dist) preview(clamp({ x: a.px + dx, y: a.py + dy, z: a.z }, w, h))
    setHover('')
  }
  function pick(name: string) {
    setHover('')
    setInspect(name)
    const opt =
      (needsStamp(s, focus) ? moves.find((m) => m.to === name && willEscape(s, focus, m)) : undefined) ??
      moves.find((m) => m.to === name)
    select(opt ?? null)
  }
  function up(e: PEvent<SVGSVGElement>) {
    if (!pointers.current.delete(e.pointerId)) return
    if (pointers.current.size === 1) {
      const { x, y, z } = current.current
      drag.current = { ...spread(), moved: true, px: x, py: y, z }
    } else if (pointers.current.size === 0) finish()
    if (!drag.current.moved && e.type === 'pointerup') {
      const item = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-stop]')
      pick(item?.getAttribute('data-stop') || '')
    }
  }
  // Keep ordinary dots behind the destination badges and visible occupants.
  const stationNames = useMemo(() => {
    const occupied = new Set(units.map((u) => u.station))
    return [
      ...Object.keys(map.stations).filter((n) => !markers.has(n) && !occupied.has(n)),
      ...stopsToFind.filter((n) => !occupied.has(n)),
      ...occupied,
    ]
  }, [map, markers, stopsToFind, occupiedKey])
  const results = (query.trim() ? findStops(map, query) : stopsToFind).slice(0, 60)
  const compact = full ? z < 1.48 : w * z < 830
  const compactHud = h < 410 || w < 840
  const tags = useMemo(() => {
    if (fallback || moves.length) return []
    const protectedNames = [...stopsToFind, ...units.map((p) => p.station), aim]
    const keepClear = protectedNames.flatMap((n) => {
      const b = labels[n]
      return b ? [{ ...viewPos(b), w: b.w * z, h: b.h * z }] : []
    })
    return pawnTags(
      units,
      screen,
      focus.id,
      human,
      modelScale,
      w,
      h,
      stopsToFind,
      (p) => roles[p.role].name,
      keepClear,
      compact && (h < 430 || w < 950),
    )
  }, [
    fallback,
    moves.length,
    labels,
    screen,
    focus.id,
    human,
    units,
    aim,
    stopsToFind,
    modelScale,
    w,
    h,
    compact,
  ])
  const trackK = full ? k * bound(0.68 + (z - 1) * 0.34, 0.68, 0.94) : k
  const behindTags = useMemo(() => {
    const hidden = new Set<string>()
    if (!tags.length) return hidden
    for (const [name, box] of Object.entries(labels)) {
      const rect = { ...viewPos(box), w: box.w * z, h: box.h * z }
      if (tags.some((tag) => overlap(rect, tag.rect))) hidden.add(name)
    }
    return hidden
  }, [tags, labels, screen])
  const report = side === 'hunter' ? s.intel.reports.at(-1) : s.intel.intercepted
  const patrol = side === 'hunter' ? currentPatrol(s) : undefined
  const [lens, setLens] = useState<'all' | 'hot' | 'off'>('all')
  const patrolAt = useMemo(
    () => new Map(patrol?.circles.flatMap((c) => coverage(map, c).map((n) => [n, c] as const))),
    [map, patrol],
  )
  const circle = patrolAt.get(hit)
  const lastZone = useMemo(
    () => new Set(report && report.round === s.round ? coverage(map, report) : []),
    [map, report, s.round],
  )
  const echoes = side === 'runner' ? s.intel.echoes : []
  const meetings = new Set(availableMeetings(s, focus))
  const canMove = moves.length > 0
  const pressure = side === 'runner' ? pursuit(s) : null
  const near = pressure?.get(hit)
  const history = s.players.filter(
    (p) =>
      p.side !== side && !p.captured && !p.escaped && s.sightings[p.id] && !units.some((v) => v.id === p.id),
  )
  const closeUp = !compact && k * z > 0.78
  const routePath = route?.path.length ? trackPath([focus.station, ...route.path].map((n) => pos[n])) : null
  const world =
    'translate(' + ((w / 2) * (1 - z) + view.x) + ' ' + ((h / 2) * (1 - z) + view.y) + ') scale(' + z + ')'
  const pin = units.find((u) => u.id === active.id)
  const installations = visibleDevices(s, side, focus)
  const nearby = useMemo(() => nearStations(map, focus), [map, focus])
  const contacts = useMemo(() => new Set(localSignals(s, focus, nearby)), [s, focus, nearby])
  const observers = side === 'runner' && hit ? watchedBy(s, hit) : []
  const feature = chances.includes(hit) ? sites[s.sites[hit]] : undefined
  const installed = installations.filter((d) => d.station === hit)
  const marker = markers.get(hit)
  const trackedKind = markers.get(tracked)
  const type = marker
    ? routeNames[marker]
    : chances.includes(hit)
      ? (feature?.name ?? '机会站')
      : interchange.has(hit)
        ? '换乘站'
        : '普通站'
  if (!measured) return <main className="board" ref={root} />
  return (
    <main
      className={'board' + (canMove ? ' picking' : '') + (suspended ? ' suspended' : '')}
      data-compact-hud={compactHud || undefined}
      ref={root}
      onMouseLeave={() => setHover('')}
    >
      <div ref={surface} className="camera-layer" style={{ inset: -margin.y + 'px ' + -margin.x + 'px' }}>
        <div className="camera-origin" style={{ inset: margin.y + 'px ' + margin.x + 'px' }}>
          <svg
            className="map"
            width={w}
            height={h}
            role="group"
            aria-label={map.title + '地铁棋盘'}
            onPointerDown={down}
            onPointerMove={pan}
            onPointerUp={up}
            onPointerCancel={up}
            onLostPointerCapture={up}
          >
            <g transform={world}>
              <City
                plan={city}
                map={map}
                w={w}
                h={h}
                traffic={trains && !suspended && !canMove}
                weather={weather}
                event={s.ops.now?.id}
                frozen={suspended || canMove}
              />
              <defs>
                <linearGradient id="route-exit" x2="0" y2="1">
                  <stop stopColor="#fffcc6" />
                  <stop offset=".48" stopColor={routeColors.exit} />
                  <stop offset="1" stopColor="#ffac1b" />
                </linearGradient>
                <linearGradient id="route-meeting" x2=".6" y2="1">
                  <stop stopColor="#b4faff" />
                  <stop offset="1" stopColor="#41caff" />
                </linearGradient>
                <linearGradient id="route-stamp" x2="0" y2="1">
                  <stop stopColor="#ccffef" />
                  <stop offset=".49" stopColor={routeColors.stamp} />
                  <stop offset="1" stopColor="#16d58f" />
                </linearGradient>
                <radialGradient id="landing-ring">
                  <stop stopColor="#ffda49" stopOpacity=".82" />
                  <stop offset=".76" stopColor="#ffcc2b" stopOpacity=".28" />
                  <stop offset="1" stopColor="#ffbf31" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="pawn-lens">
                  <stop stopColor="white" stopOpacity=".12" />
                  <stop offset=".78" stopColor="white" stopOpacity="0" />
                  <stop offset="1" stopColor="white" stopOpacity=".36" />
                </radialGradient>
              </defs>
              {canMove && (
                <rect
                  x={-w}
                  y={-h}
                  width={3 * w}
                  height={3 * h}
                  fill="#040c20"
                  opacity=".39"
                  pointerEvents="none"
                />
              )}
              {paths.map((l) => (
                <g
                  key={l.id}
                  fill="none"
                  opacity={line && l.id !== line ? 0.15 : canMove && !line ? 0.42 : 1}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path
                    d={l.d}
                    transform={'translate(0 ' + 5 * trackK + ')'}
                    stroke="#010711"
                    opacity=".8"
                    strokeWidth={10.2 * trackK}
                  />
                  <path
                    d={l.d}
                    transform={'translate(0 ' + 3 * trackK + ')'}
                    stroke={l.color}
                    opacity={line === l.id ? 0.56 : 0.36}
                    strokeWidth={7.7 * trackK}
                  />
                  {s.ops.now?.line === l.id && (
                    <path
                      className="work-light"
                      d={l.d}
                      stroke={s.ops.now.id === 'work' ? '#ffc67a' : '#8cf4ff'}
                      strokeWidth={12 * trackK}
                    />
                  )}
                  {closeUp && (!canMove || line === l.id) && (
                    <path
                      d={l.d}
                      stroke={l.color}
                      strokeWidth={(line === l.id ? 18 : 13) * trackK}
                      opacity={line === l.id ? 0.33 : 0.07}
                    />
                  )}
                  <path d={l.d} stroke="#04101f" strokeWidth={8 * trackK} />
                  <path
                    d={l.d}
                    stroke={l.color}
                    strokeOpacity={line === l.id ? 1 : 0.68}
                    strokeWidth={(line === l.id ? 8.1 : 5.7) * trackK}
                  />
                  <path
                    d={l.d}
                    transform={'translate(0 ' + -1.45 * trackK + ')'}
                    stroke="#fff"
                    opacity={line === l.id ? 0.5 : 0.22}
                    strokeWidth={1.06 * trackK}
                  />
                </g>
              ))}
              {map.name === '上海' &&
                (!line || ['3', '4'].includes(line)) &&
                (() => {
                  const stations = map.lines.find((l) => l.id === '4')!.stops
                  const d = trackPath(stations.slice(0, stations.indexOf('宝山路') + 1).map((n) => pos[n]))
                  return (
                    <path
                      d={d}
                      fill="none"
                      stroke="#ffcf48"
                      strokeWidth={2.4 * trackK}
                      strokeDasharray={8 * trackK + ' ' + 5 * trackK}
                      opacity={line === '4' ? 0.18 : line === '3' ? 1 : 0.68}
                    />
                  )
                })()}
              {city && (
                <g opacity={canMove || line ? 0.5 : 1} pointerEvents="none">
                  <CityFront plan={city} />
                </g>
              )}
              {trains && !suspended && (!canMove || !!line) && (
                <Traffic paths={paths} selected={line} k={trackK} />
              )}
              {patrol && <PatrolMarks patrol={patrol} frame={frame} positions={pos} lens={lens} />}
              {report?.kind === 'line' && lastZone.size > 1 && (
                <path
                  d={trackPath([...lastZone].map((n) => pos[n]))}
                  fill="none"
                  stroke="#5ff4cf"
                  strokeOpacity=".86"
                  strokeWidth={4 * k}
                  strokeDasharray={7 * k + ' ' + 4 * k}
                  strokeLinecap="round"
                  pointerEvents="none"
                />
              )}
              {advice && (
                <path
                  d={trackPath(advice.stops.map((n) => pos[n]))}
                  stroke="#ffde5c"
                  className="planned"
                  strokeWidth={3.8 * k}
                  fill="none"
                  strokeDasharray={7 * k + ' ' + 5 * k}
                />
              )}
              {numbers.map((n) => (
                <g
                  key={n.id}
                  transform={'translate(' + n.x + ' ' + n.y + ') scale(' + k + ')'}
                  opacity={line && line !== n.id ? 0.24 : 1}
                >
                  <rect
                    x={-n.width / 2}
                    y="-8"
                    width={n.width}
                    height="16"
                    rx="4"
                    fill={n.color}
                    stroke="#0c1929"
                    strokeWidth="1.6"
                  />
                  <text
                    y="4"
                    textAnchor="middle"
                    fontFamily="Arial"
                    fontSize="11.5"
                    fontWeight="900"
                    fill="#091421"
                  >
                    {n.id}
                  </text>
                </g>
              ))}
              {canMove && (
                // Fade the group once so shared sections don't brighten with every possible journey.
                <g fill="none" strokeWidth={5 * k} opacity={routePath ? 0.55 : 0.78}>
                  {moves
                    .filter((m) => m.path.length > 0)
                    .map((m, i) => (
                      <path
                        d={trackPath([focus.station, ...m.path].map((n) => pos[n]))}
                        stroke={map.lines.find((l) => l.id === m.line)?.color}
                        key={i}
                      />
                    ))}
                </g>
              )}
              {routePath && (
                <g fill="none" strokeLinejoin="round" pointerEvents="none">
                  <path d={routePath} stroke="#ffd34b" strokeWidth={15 * k} opacity=".33" />
                  <path d={routePath} stroke="#fff39e" strokeWidth={8.4 * k} />
                  <path d={routePath} stroke="#b8640a" strokeWidth={5 * k} />
                  <path d={routePath} stroke="#ffdd47" className="travel" strokeWidth={5.2 * k} />
                </g>
              )}
              {clip && (
                <g
                  key={clip.number}
                  className="move-light"
                  style={{ animationDuration: clip.duration + 230 + 'ms' }}
                  pointerEvents="none"
                  stroke={teamColor[roles[clip.role].side]}
                  fill="none"
                >
                  <path
                    d={trackPath(clip.stops.map((n) => pos[n]))}
                    strokeWidth={6 * k}
                    strokeLinecap="round"
                    opacity=".4"
                  />
                  <path
                    d={trackPath(clip.stops.map((n) => pos[n]))}
                    strokeWidth={2.2 * k}
                    strokeLinecap="round"
                    pathLength={1}
                    className="move-trace"
                    style={{ animationDuration: clip.duration + 'ms' }}
                    stroke="#ffffff"
                  />
                  {clip.via.map((n, i) => (
                    <circle key={i} cx={pos[n].x} cy={pos[n].y} r={16 * k} strokeWidth={2 * k} />
                  ))}
                </g>
              )}
              {stationNames.map((n) => {
                const ptScreen = screen[n]
                // The coach follows the same SVG node after a long pan.
                // Preserve its few waypoints even outside the drawing margin.
                if (
                  !framing?.includes(n) &&
                  (ptScreen.x < -margin.x ||
                    ptScreen.x > w + margin.x ||
                    ptScreen.y < -margin.y ||
                    ptScreen.y > h + margin.y)
                )
                  return null
                const pt = pos[n],
                  selected = hit === n || chosen?.to === n,
                  kind = markers.get(n),
                  exit = kind === 'exit',
                  meeting = kind === 'meeting',
                  echo = echoes.find((e) => e.station === n),
                  retiring = s.ops.shift?.closing.includes(n),
                  chance = chances.includes(n),
                  site = sites[s.sites[n]],
                  post =
                    installations.find((d) => d.station === n && d.side !== side) ??
                    installations.find((d) => d.station === n),
                  inSight = nearby.has(n),
                  contact = contacts.has(n),
                  large = interchange.has(n)
                const player = units.find((p) => p.station === n)
                const reach = lit.has(n) && n !== focus.station
                const danger =
                  reach &&
                  pressure?.get(n)?.close &&
                  (!exit || !moves.some((m) => m.to === n && willEscape(s, focus, m)))
                const prominent = !!(player || kind || selected || reach || n === aim || contact)
                const label = prominent || !behindTags.has(n) ? labels[n] : undefined
                const pretty = stationCaption(n)
                const style =
                  selected || reach
                    ? '#ffdd5f'
                    : player
                      ? teamColor[player.side]
                      : kind
                        ? routeColors[kind]
                        : large
                          ? '#f2f7ff'
                          : '#d4e2ef'
                const opacity =
                  selectedLine && !selectedLine.stops.includes(n) && !player && !reach && !contact ? 0.28 : 1
                return (
                  <g
                    key={n}
                    data-stop={n}
                    data-reach={reach || undefined}
                    data-sight={inSight ? (contact ? 'signal' : 'clear') : undefined}
                    className="station"
                    role="button"
                    aria-label={
                      n +
                      (kind ? ' ' + routeNames[kind] : '') +
                      (reach ? ' 可达' : '') +
                      (inSight ? (contact ? ' 近距有信号' : ' 近距无信号') : '')
                    }
                    tabIndex={reach ? 0 : -1}
                    onFocus={(e) => {
                      // Keyboard navigation uses the camera instead of native
                      // scroll so that layers and the minimap remain aligned.
                      if (!reach || !e.currentTarget.matches(':focus-visible')) return
                      const { x, y } = screen[n]
                      if (x < 25 || x > w - 25 || y < 60 || y > h - 50)
                        fly(clamp({ x: (w / 2 - pt.x) * z, y: (h / 2 - pt.y) * z, z }, w, h))
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        e.stopPropagation()
                        pick(n)
                      }
                    }}
                    onPointerEnter={(e) => {
                      if (e.pointerType === 'mouse' && !pointers.current.size) setHover(n)
                    }}
                    onPointerLeave={() => setHover('')}
                    opacity={opacity}
                  >
                    {label?.leader && (
                      <line
                        x1={pt.x}
                        y1={pt.y}
                        x2={label.leader.x}
                        y2={label.leader.y}
                        stroke={style}
                        strokeWidth={1.3 / z}
                        opacity=".88"
                        pointerEvents="none"
                      />
                    )}
                    <g transform={'translate(' + pt.x + ' ' + pt.y + ') scale(' + k + ')'}>
                      {reach && (
                        <circle
                          r={22}
                          className="reach"
                          fill="url(#landing-ring)"
                          opacity=".97"
                          pointerEvents="none"
                        />
                      )}
                      {inSight && (
                        <circle
                          className="sight-ring"
                          r={kind || contact ? 18 : 15}
                          stroke={contact ? '#ffb64b' : '#87bdff'}
                          fill={contact ? '#ffae3a26' : '#478df51f'}
                          strokeWidth={contact ? 2.8 : 1.85}
                          strokeDasharray={contact ? undefined : '4 2'}
                        />
                      )}
                      {danger && (
                        <circle
                          className="risk-zone"
                          r={19}
                          fill="none"
                          stroke="#ff546e"
                          strokeWidth={3}
                          strokeDasharray="5 3"
                        />
                      )}
                      {echo && (
                        <g transform="translate(12 -14)" pointerEvents="none">
                          <circle r="8" fill="#0b2335" stroke="#ff94de" strokeWidth="2" />
                          <text textAnchor="middle" y="3.6" fill="#ffb9e8" fontSize="10" fontWeight="900">
                            假
                          </text>
                        </g>
                      )}
                      {tracked === n && (
                        <circle
                          r={kind ? 22 : 19}
                          fill="none"
                          stroke="#fff7d3"
                          strokeWidth="2.8"
                          strokeDasharray="4 2"
                        />
                      )}
                      {lastZone.has(n) && (
                        <circle
                          r={chance ? 15 : 12}
                          fill="#28f2c426"
                          stroke="#28f2c4"
                          strokeWidth="2"
                          strokeDasharray="4 3"
                        />
                      )}
                      {selected && (
                        <path
                          d="M-18 -10v-7h7 M11 -17h7v7 M18 10v7h-7 M-11 17h-7v-7"
                          fill="none"
                          stroke="#ffea80"
                          strokeWidth="2.7"
                        />
                      )}
                      {reach && <circle r="15" fill="#ffda44" opacity=".22" stroke="#ffe878" />}
                      {!chance && !kind && (
                        <g>
                          <ellipse rx={large ? 9 : 5.2} ry={large ? 6.7 : 3.6} cy="5" fill="#060d18" />
                          <ellipse
                            rx={large ? 8 : 5}
                            ry={large ? 6 : 3.5}
                            cy="3"
                            fill={large ? '#8ba2bd' : '#6d8197'}
                          />
                        </g>
                      )}
                      {kind ? (
                        <g
                          className={
                            'route-plate ' + (exit ? 'exit-mark' : meeting ? 'meeting-mark' : 'checkpoint')
                          }
                          color={routeColors[kind]}
                          opacity={meeting && side === 'runner' && !meetings.has(n) ? 0.56 : 1}
                        >
                          {retiring && (
                            <path
                              d="M-17 -17H17V19H-17Z"
                              stroke="#ff916a"
                              strokeWidth="2"
                              fill="none"
                              strokeDasharray="4 2"
                            />
                          )}
                          <RouteGlyph
                            kind={kind}
                            checked={meeting && side === 'runner' && focus.visits.includes(n)}
                            raised
                          />
                        </g>
                      ) : chance ? (
                        <g className="chance-mark">
                          <rect
                            x="-9.5"
                            y="-9.5"
                            width="19"
                            height="19"
                            rx="4.5"
                            transform="rotate(45)"
                            stroke="#0b1327"
                            strokeWidth="1.8"
                            fill={site?.color ?? '#8c4bdd'}
                          />
                          <path
                            d="M-9 -2L-1 -10Q0 -11 2 -9L8 -3"
                            fill="none"
                            stroke="white"
                            strokeOpacity=".62"
                            strokeWidth="1.4"
                          />
                          <text fontWeight="900" fontSize="16" fill="#0c1627" textAnchor="middle" y="5.4">
                            {site?.symbol ?? '?'}
                          </text>
                        </g>
                      ) : (
                        <>
                          <ellipse
                            rx={large ? 8.4 : 5.2}
                            ry={large ? 6.8 : 4.15}
                            stroke="#0c1726"
                            strokeWidth={large ? 1.8 : 1.55}
                            fill={reach ? '#ffdf55' : large ? '#fbffff' : '#e6f5ff'}
                          />
                          {large && <ellipse rx="3.9" ry="2.85" fill="#182334" />}
                        </>
                      )}
                      {post && (
                        <g>
                          <circle
                            r="16"
                            fill="none"
                            stroke={devices[post.kind].good ? '#44ffb7' : '#ff9674'}
                            strokeWidth="2"
                            strokeDasharray="3 3"
                          />
                          <path
                            d="M 9 -7 L 14 -19 L 19 -7 Z"
                            fill={devices[post.kind].good ? '#44ffb7' : '#ff9674'}
                          />
                        </g>
                      )}
                      {reach && (
                        <circle
                          r={kind ? 21 : chance ? 14 : 9}
                          stroke="#ffdf58"
                          strokeWidth="2.7"
                          fill="none"
                        />
                      )}
                      {contact && (
                        <g className="contact-marker" transform="translate(-12 -13)">
                          <circle r={9.3} stroke="#3c2408" strokeWidth="1.7" fill="#ffb546" />
                          <text y="5" fill="#1b160f" fontWeight="950" fontSize="14" textAnchor="middle">
                            !
                          </text>
                        </g>
                      )}
                      <circle
                        className="station-hit"
                        r={full ? 11 : Math.max(13, 11 / (k * z))}
                        fill="transparent"
                      />
                    </g>
                    {label && (names || prominent || selectedLine?.stops.includes(n)) && (
                      <>
                        {(player || (kind && compact) || label.leader) && (
                          <rect
                            x={label.x}
                            y={label.y}
                            width={label.w}
                            height={label.h}
                            rx={3 / z}
                            fill="#041222"
                            fillOpacity=".94"
                            stroke={style}
                            strokeOpacity=".52"
                            strokeWidth={0.9 / z}
                            pointerEvents="none"
                          />
                        )}
                        <text
                          className="stop-label"
                          data-important={prominent || !!selectedLine || undefined}
                          x={label.x + label.w / 2}
                          y={label.y + label.h * 0.5}
                          dy=".34em"
                          fill={style}
                          textAnchor="middle"
                          fontSize={label.font}
                          fontWeight={prominent || label.bold ? 750 : 600}
                          strokeWidth={Math.max(3.6 / z, (reach || selected ? 5 : 3.8) * k)}
                        >
                          {pretty}
                        </text>
                      </>
                    )}
                  </g>
                )
              })}
              {history.map((p) => {
                const last = s.sightings[p.id],
                  pt = pos[last.station]
                return (
                  <g
                    className="last"
                    key={p.id}
                    transform={'translate(' + pt.x + ' ' + pt.y + ') scale(' + k + ')'}
                    pointerEvents="none"
                  >
                    <circle
                      r="14"
                      fill="#0b1724"
                      stroke={teamColor[p.side]}
                      strokeWidth="1.9"
                      strokeDasharray="3 2"
                    />
                    <UserRound x="-9" y="-10" width="18" height="18" color={teamColor[p.side]} />
                    <text
                      textAnchor="middle"
                      y="-17"
                      fill={teamColor[p.side]}
                      fontSize="11"
                      fontWeight="bold"
                    >
                      {last.origin ? '出发站' : 'R' + last.round + ' 目击'}
                    </text>
                  </g>
                )
              })}
              {patrol && lens !== 'off' && (
                <PatrolBadges
                  patrol={patrol}
                  frame={frame}
                  positions={pos}
                  zoom={z}
                  labels={labels}
                  numbers={numbers}
                  k={k}
                  screen={screen}
                  w={w}
                  h={h}
                />
              )}
              {fallback &&
                units
                  .filter((u) => u.id !== pin?.id)
                  .concat(pin ? [pin] : [])
                  .map((p) => (
                    <Token
                      key={p.id}
                      p={p}
                      at={pos[p.station]}
                      active={active.id === p.id}
                      own={human}
                      k={modelScale / z}
                    />
                  ))}
              {!fallback &&
                units.map((u) => (
                  <g
                    key={u.id}
                    transform={
                      'translate(' +
                      pos[u.station].x +
                      ' ' +
                      pos[u.station].y +
                      ') scale(' +
                      modelScale / z +
                      ')'
                    }
                    pointerEvents="none"
                  >
                    <g color={teamColor[u.side]}>
                      {human && u.id === focus.id && !clip && !tags.some(({ p }) => p.id === u.id) && (
                        <path
                          d="M-12 -102L0 -97L12 -102V-93L0 -84L-12 -93Z"
                          stroke="#041728"
                          strokeWidth="3"
                          strokeLinejoin="round"
                          fill="white"
                        />
                      )}
                      <ellipse cy="7" rx="36" ry="17" fill="#010713" opacity=".72" />
                      <ellipse
                        cy="5"
                        rx="32"
                        ry="16"
                        fill="#031320"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      />
                      <ellipse
                        cy="2"
                        rx="31"
                        ry="15"
                        fill="#0a192c"
                        stroke="currentColor"
                        strokeWidth="2.1"
                      />
                      <ellipse cy="2" rx="29" ry="14" fill="currentColor" fillOpacity=".23" />
                      <ellipse cy="2" rx="29" ry="14" fill="url(#pawn-lens)" />
                      <ellipse
                        cy="2"
                        rx="23"
                        ry="10.8"
                        fill="#02091a"
                        fillOpacity=".44"
                        stroke="currentColor"
                        strokeWidth="1"
                        strokeDasharray="10 3 1 3"
                      />
                      <path
                        d="M-18 14Q0 21 18 14"
                        stroke="#fff"
                        strokeOpacity=".8"
                        strokeWidth="1.7"
                        fill="none"
                      />
                      {u.id === focus.id && (
                        <path
                          d="M-35 -4l6 5-6 5 M35 -4l-6 5 6 5"
                          stroke="white"
                          strokeWidth="3"
                          fill="none"
                          strokeLinejoin="round"
                        />
                      )}
                    </g>
                    <ellipse
                      cy="1"
                      rx="34"
                      ry="18"
                      fill="none"
                      stroke={teamColor[u.side]}
                      strokeWidth="1.5"
                      strokeOpacity={u.id === focus.id ? 1 : 0.28}
                      className={u.id === focus.id ? 'wave' : ''}
                    />
                  </g>
                ))}
              {!canMove &&
                units.map((u) => (
                  <circle
                    key={u.id}
                    className="pin-hit"
                    data-stop={u.station}
                    cx={pos[u.station].x}
                    cy={pos[u.station].y - (30 * modelScale) / z}
                    r={Math.max(10, 18 * modelScale) / z}
                    fill="transparent"
                    onPointerEnter={(e) => {
                      if (e.pointerType === 'mouse') setHover(u.station)
                    }}
                    onPointerLeave={() => setHover('')}
                  />
                ))}
            </g>
          </svg>
          {!fallback && (
            <Models
              clip={clip}
              suspended={suspended}
              units={units}
              w={w}
              h={h}
              screen={screen}
              scale={modelScale}
              active={focus.id}
              onError={() => setFallback(true)}
            />
          )}
          {clip && <Arrival key={clip.number} clip={clip} screen={screen} scale={modelScale} />}
          {tags.map(({ p, left, top, side: offset }) => {
            const incoming = clip?.id === p.id
            return (
              <span
                key={p.id}
                className={
                  'pawn-name ' +
                  p.side +
                  (p.id === focus.id ? ' own' : '') +
                  (offset > 0 ? ' side-tag' : offset < 0 ? ' left-tag' : '') +
                  (incoming ? ' incoming' : '')
                }
                style={{
                  animationDelay: incoming
                    ? clip.duration * 0.85 + (clip.signal ? 320 : 0) + 'ms'
                    : undefined,
                  left,
                  top,
                }}
              >
                {roles[p.role].name}
                {human && p.id === focus.id ? ' · 你' : ''}
              </span>
            )
          })}
        </div>
      </div>
      {place && inspect && place.x > -6 && place.x < w + 6 && place.y > -6 && place.y < h + 6 && (
        <div className="station-pop" style={stationCard(place, screen[focus.station], w, h)}>
          <div className="row">
            <strong>{hit}</strong>
            <Lines state={s} name={hit} />
            <button className="mini close" aria-label="关闭站点" onClick={() => pick('')}>
              <X size={15} />
            </button>
          </div>
          <div className="stop-meta">
            {marker && <RouteIcon kind={marker} size={16} />}
            {type}
            {target && <span style={{ color: teamColor[target.side] }}> · {roles[target.role].name}</span>}
            {interchange.has(hit) && <Passages map={map} station={hit} modifier={modifier} />}
          </div>
          {nearby.has(hit) && (
            <div className="station-explain" style={{ color: contacts.has(hit) ? '#ffc369' : '#8fcbff' }}>
              个人视野 · 相距 {nearby.get(hit)} 站 · {contacts.has(hit) ? '有敌方信号' : '无敌方信号'}
              {side === 'hunter' && '（隐身免显，假人也可触发）'}
            </div>
          )}
          {circle && (
            <div className="station-explain" style={{ color: circle.count ? '#ffb074' : '#8fcbff' }}>
              R{circle.round} 巡检 · {circle.center}一带共 {circle.count} 个信号
              {s.intel.checked?.stops.includes(hit) ? ' · 本站已查' : ''}
            </div>
          )}
          {observers.length > 0 && (
            <div className="station-explain danger-notice">
              进入{observers.map((q) => roles[q.role].name).join('、')}的视野 · 隐身可避开近距信号
            </div>
          )}
          {s.meetings.includes(hit) && (
            <div className="station-explain">
              {side === 'hunter'
                ? meetingRule(s) + '进度保密。'
                : focus.visits.includes(hit)
                  ? '此站已联络'
                  : !needsMeeting(s, focus)
                    ? '联络已完成'
                    : meetings.has(hit)
                      ? '停在这里完成第 ' + (focus.visits.length + 1) + ' 次联络，路过无效'
                      : '距首站太近，两站至少相隔 ' + s.gap + ' 站'}
            </div>
          )}
          {s.exits.includes(hit) && needsMeeting(s, focus) && (
            <div className="station-explain">尚需停靠 {meetingGoal(s) - focus.visits.length} 处联络站</div>
          )}
          {echoes
            .filter((e) => e.station === hit)
            .map((e, i) => (
              <div key={i} className="station-explain">
                本方假信号 · 持续至第 {e.through} 轮
              </div>
            ))}
          {s.ops.checkpoints.includes(hit) && (
            <div className="station-explain stamp-ticket">夜渡盟途经验票，首次领证时赠下家一次免费换乘。</div>
          )}
          {s.ops.shift?.closing.includes(hit) && (
            <div className="station-explain">第 {s.ops.shift.round} 轮开始时关闭</div>
          )}
          {s.ops.shift?.opening.includes(hit) && (
            <div className="station-explain">预计第 {s.ops.shift.round} 轮开放撤离</div>
          )}
          {near && near.cost > 0 && (
            <div className={'station-explain' + (near.close ? ' danger-notice' : '')}>
              {near.name}从当前线路出发，基础 {near.cost} 点可达。未计技能、道具与事件。
            </div>
          )}
          {feature && (
            <div className="station-explain" style={{ color: feature.color }}>
              {feature.desc}
            </div>
          )}
          {installed.map((d) => (
            <div className="station-explain" key={d.side}>
              {d.side === side ? '己方装置' : '视野内的敌方陷阱'} · {devices[d.kind].name} · 至第 {d.through}{' '}
              轮<br />
              {devices[d.kind].desc}
            </div>
          ))}
          {canMove && options.length === 0 && (
            <div className="station-explain">
              {target?.side !== side && target ? '对手封堵，无法通过' : '本次行动无法到达'}
            </div>
          )}
          {!options.length && hit !== focus.station && !focus.captured && !focus.escaped && (
            <button
              className="station-go"
              onClick={() => {
                setGoal(hit === goal ? '' : hit)
                setInspect('')
                setHover('')
                locate()
              }}
            >
              <Route size={14} />
              {hit === goal ? '取消路线规划' : '规划到此站的路线'}
              <ArrowRight size={14} />
            </button>
          )}
          {options.map((m, i) => (
            <button
              className={'station-go' + (chosen === m ? ' chosen' : '')}
              key={i}
              onClick={() => (chosen === m ? confirm(m) : select(m))}
            >
              {m.via
                ? '途经 ' + m.via
                : m.path.length
                  ? m.legs.length > 1
                    ? m.legs.map((l) => l.line).join(' → ') + ' · 途中换乘'
                    : '前往 · ' + lineName(m.line!, map)
                  : m.line === focus.line
                    ? m.deposit
                      ? '待命预付换乘'
                      : '原地待命'
                    : '仅换乘 ' + lineName(m.line!, map)}{' '}
              <span>
                {meetings.has(m.to) && m.path.length > 0 && '联络 '}
                {needsStamp(s, focus) && m.path.some((n) => s.ops.checkpoints.includes(n)) && (
                  <RouteIcon kind="stamp" size={15} />
                )}
                {m.cost} 点 <ArrowRight size={13} />
              </span>
            </button>
          ))}
        </div>
      )}
      {advice && (
        <div className="trip hud">
          <div className="row">
            <b>
              {trackedKind && <RouteIcon kind={trackedKind} />} 前往 {tracked}
            </b>
            <button className="mini close" title="取消规划" onClick={() => setGoal('')}>
              <X size={15} />
            </button>
          </div>
          <small>
            {advice.stops.length - 1} 站 · 预计 {advice.cost} 点（{focus.prepaid ? '已计预付' : '基础费用'}）
          </small>
          {needsMeeting(s, focus) && s.exits.includes(tracked) && (
            <small className="blocked-route">
              仅预览出口 · 尚缺 {meetingGoal(s) - focus.visits.length} 处联络
            </small>
          )}
          {guidance?.stamp && s.exits.includes(tracked) && (
            <small className="via-route">途经{guidance.stamp}验票</small>
          )}
          {guidance?.avoided && <small className="via-route">已绕开{guidance.avoided}的巡轨署</small>}
          {guidance?.blocked && (
            <small className="blocked-route">{guidance.blocked}被封锁，暂时无法通行</small>
          )}
          {guidance?.contact && <small className="blocked-route">途经{guidance.contact}有已知目标</small>}
          {shift?.closing.includes(tracked) && (
            <small className="blocked-route">第 {shift.round} 轮起关闭</small>
          )}
          {map.exits.includes(tracked) && !s.exits.includes(tracked) && (
            <small className="blocked-route">此站当前不开放撤离</small>
          )}
          {nextLeg && (
            <button
              className="trip-go"
              onClick={() => {
                select(nextLeg)
                setInspect(nextLeg.to)
              }}
            >
              沿路线到 {nextLeg.to}
              <span>
                {nextLeg.cost} 点 <ArrowRight size={12} />
              </span>
            </button>
          )}
          {advice.legs.map((leg, i) => (
            <button key={i} onClick={() => jump(leg.to)}>
              <i className="lineNo" style={{ background: map.lines.find((l) => l.id === leg.line)!.color }}>
                {leg.line}
              </i>
              {leg.from}
              <ArrowRight size={12} />
              {leg.to}
              <span>
                {leg.steps} 站{leg.transfer ? ' · 换 ' + leg.transfer + ' 点' : ''}
              </span>
            </button>
          ))}
        </div>
      )}
      <div className="layer-control">
        <button
          className={'hud layer-trigger' + (line ? ' highlight' : '')}
          aria-expanded={menu}
          onClick={() => {
            setMenu(!menu)
            setSearch(false)
          }}
        >
          <Layers size={16} />
          <span>{line ? lineName(line, map) : '线路筛选'}</span>
          <ChevronDown size={14} />
        </button>
        <button
          className="hud find-btn"
          aria-label="查找车站"
          title="查找车站"
          onClick={() => {
            setSearch(!search)
            setMenu(false)
          }}
        >
          <Search size={17} />
        </button>
        <DispatchButton s={s} open={dispatch} />
        {search && (
          <div className="hud layer-panel search-stations">
            <input
              autoFocus
              aria-label="输入站名"
              placeholder="输入站名"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && results.length) jump(results[0])
              }}
            />
            <small>
              {query
                ? '匹配车站'
                : (s.meetings.length ? '联络站 ' + s.meetings.length + ' · ' : '') +
                  '撤离点 ' +
                  s.exits.length +
                  (s.ops.checkpoints.length ? ' · 验票站 ' + s.ops.checkpoints.length : '')}
            </small>
            {results.map((n) => {
              const kind = markers.get(n)
              return (
                <button key={n} onClick={() => jump(n)}>
                  {n}
                  <Lines state={s} name={n} />
                  {kind && (
                    <small className="station-tag" style={{ color: routeColors[kind] }}>
                      <RouteIcon kind={kind} size={15} />
                      {routeNames[kind]}
                    </small>
                  )}
                </button>
              )
            })}
            {!results.length && <p>未找到此站</p>}
          </div>
        )}
        {menu && (
          <div className="layer-panel hud">
            <div className="layer-switches">
              <button
                aria-pressed={names}
                onClick={() => {
                  save('labels', !names)
                  setNames(!names)
                }}
              >
                <Eye size={14} />
                站名
              </button>
              <button
                aria-pressed={trains}
                onClick={() => {
                  save('trains', !trains)
                  setTrains(!trains)
                }}
              >
                <TrainFront size={14} />
                车船
              </button>
              <button
                aria-pressed={weather}
                onClick={() => {
                  save('weather', !weather)
                  setWeather(!weather)
                }}
              >
                <CloudSun size={14} />
                光影
              </button>
            </div>
            <button
              className="directory-trigger"
              onClick={() => {
                setMenu(false)
                setDirectory(true)
              }}
            >
              <ListTree size={15} />
              全网站序<span>{map.lines.length} 条</span>
            </button>
            <button
              className={!line ? 'on' : ''}
              onClick={() => {
                setLine('')
                setMenu(false)
              }}
            >
              全部线路
            </button>
            {paths.map((l) => (
              <button
                key={l.id}
                className={line === l.id ? 'on' : ''}
                onClick={() => {
                  displayLine(line === l.id ? '' : l.id)
                }}
              >
                <i style={{ background: l.color }} />
                {lineName(l.id, map)}
                <span>{l.stops.length} 站</span>
              </button>
            ))}
          </div>
        )}
      </div>
      {!!map.deployment && z > 1.04 && (
        <div className="mini-overview hud">
          <svg
            viewBox="0 0 1000 740"
            aria-label="点击总览定位"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect()
              fly(
                clamp(
                  {
                    x: (0.5 - (e.clientX - rect.left) / rect.width) * w * z,
                    y: (0.5 - (e.clientY - rect.top) / rect.height) * h * z,
                    z,
                  },
                  w,
                  h,
                ),
              )
              setInspect('')
            }}
          >
            <g transform={miniProjection}>
              {paths.map((l) => (
                <path
                  key={l.id}
                  fill="none"
                  strokeWidth="8"
                  stroke={l.color}
                  opacity=".45"
                  d={trackPath(
                    l.stops.map((n) => ({ x: map.stations[n][0], y: map.stations[n][1] })),
                    l.loop,
                  )}
                />
              ))}
              {advice && (
                <path
                  d={trackPath(advice.stops.map((n) => ({ x: map.stations[n][0], y: map.stations[n][1] })))}
                  fill="none"
                  stroke="#ffeb89"
                  strokeWidth="13"
                />
              )}
              {[...lastZone].map((n) => (
                <circle key={n} cx={map.stations[n][0]} cy={map.stations[n][1]} r="8" fill="#5bffda" />
              ))}
              {lens !== 'off' &&
                patrol?.circles
                  .filter((c) => c.count)
                  .map((c) => (
                    <circle
                      key={c.center}
                      cx={map.stations[c.center][0]}
                      cy={map.stations[c.center][1]}
                      r={c.radius}
                      fill="#ff984f47"
                      stroke="#ffae72"
                      strokeWidth="9"
                    />
                  ))}
              {Array.from(markers, ([n, kind]) => (
                <g
                  key={n}
                  transform={'translate(' + map.stations[n][0] + ' ' + map.stations[n][1] + ') scale(1.25)'}
                >
                  <RouteGlyph kind={kind} />
                </g>
              ))}
            </g>
            <rect
              ref={mini}
              {...windowRect(view, w, h)}
              fill="#d8edf511"
              stroke="#dbe9f5"
              strokeWidth="7"
              rx="10"
            />
            <g transform={miniProjection}>
              {units.map((u) => (
                <circle
                  key={u.id}
                  cx={map.stations[u.station][0]}
                  cy={map.stations[u.station][1]}
                  r="22"
                  fill={teamColor[u.side]}
                  stroke="#051528"
                  strokeWidth="6"
                />
              ))}
            </g>
          </svg>
          <button
            onClick={() => {
              pick('')
              fly(initial)
            }}
          >
            {map.lines.length} 条交路 · {stationNames.length} 站<Maximize size={12} />
          </button>
        </div>
      )}
      <div className="map-tools">
        <button className="hud" title="定位我的特员" aria-label="定位我的特员" onClick={locate}>
          <Crosshair size={18} />
        </button>
        <div className="hud tool-stack">
          <button title="放大" aria-label="放大" disabled={z >= maxZoom} onClick={() => zoom(1.28)}>
            <Plus size={19} />
          </button>
          <button title="缩小" aria-label="缩小" disabled={z === 1} onClick={() => zoom(1 / 1.28)}>
            <Minus size={19} />
          </button>
          <button
            title="恢复全图"
            aria-label="恢复全图"
            onClick={() => {
              pick('')
              fly(initial)
            }}
          >
            <Maximize size={16} />
          </button>
        </div>
      </div>
      <button className="legend hud" onClick={openRules} title="查看地图规则">
        <span>
          <i className="unit-key runner" />
          {teamName.runner}
        </span>
        <span>
          <i className="unit-key hunter" />
          {teamName.hunter}
        </span>
        <b />
        <span>
          <RouteIcon kind="exit" />
          撤离点
        </span>
        {!!s.meetings.length && (
          <span>
            <RouteIcon kind="meeting" />
            联络站
          </span>
        )}
        {s.ops.checkpoints.length > 0 && (
          <span>
            <RouteIcon kind="stamp" />
            验票站
          </span>
        )}
        <span>
          <i className="q-mark">
            <i>?</i>
          </i>
          机会站
        </span>
        <span>
          <i className="transfer-key" />
          换乘站
        </span>
      </button>
      {patrol && (
        <PatrolHud
          key={patrol.round}
          s={s}
          patrol={patrol}
          lens={lens}
          setLens={setLens}
          intel={intel}
          locate={(c, station) => {
            if (station) return jump(station)
            setInspect('')
            setLine('')
            const { x, y, rx, ry } = projectCircle(c, { frame, positions: pos })
            fly(
              frameStops(
                [
                  { x: x - rx, y: y - ry },
                  { x: x + rx, y: y + ry },
                ],
                w,
                h,
                maxZoom,
              ),
            )
          }}
        />
      )}
      {!patrol && side === 'hunter' && report && 'count' in report && (
        <div className="history hud candidates">
          <button onClick={intel} className="intel-open">
            <ScanLine size={14} />R{report.round} · {report.center} · {Number(report.count)} 个信号{' '}
            <ArrowRight size={12} />
          </button>
        </div>
      )}
      {side === 'runner' && report && (
        <div className="history hud candidates">
          <button onClick={intel} className="intel-open">
            <ScanLine size={15} />
            已截获 R{report.round} · {report.center}
            {report.line ? ' 沿线' : ' 周边'}
            <ArrowRight size={12} />
          </button>
        </div>
      )}
      {!patrol && !report && history.length > 0 && (
        <div className="history hud">
          {compactHud ? (
            <button
              className="sighting-toggle"
              onClick={() => setShowHistory(!showHistory)}
              aria-expanded={showHistory}
            >
              <ScanLine size={15} />
              位置记录 {history.length}
              <ChevronDown size={13} />
            </button>
          ) : (
            <ScanLine size={15} />
          )}
          {(!compactHud || showHistory) && (
            <span>
              {history
                .map((p) => {
                  const last = s.sightings[p.id]
                  return roles[p.role].name + (last.origin ? ' 出发站 · ' : ' 上次目击 · ') + last.station
                })
                .join(' / ')}
            </span>
          )}
        </div>
      )}
      {directory && (
        <LineDirectory
          map={map}
          origin={focus.station}
          initial={line || focus.line || undefined}
          modifier={s.settings.transfer}
          available={Object.fromEntries(chances.map((n) => [n, s.sites[n]]))}
          exits={s.exits}
          stamps={s.ops.checkpoints}
          meetings={s.meetings}
          close={() => setDirectory(false)}
          jump={(n) => {
            setDirectory(false)
            jump(n)
          }}
          highlight={(l) => {
            setDirectory(false)
            displayLine(l.id)
          }}
        />
      )}
      {children}
    </main>
  )
}
