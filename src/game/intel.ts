import { connector, lineName, network } from './rail'
import { centerBlock } from './sight'
import { onBoard } from './score'
import type { BoardMap, GameState, Line, Player, Side, Station } from './types'

export const scanActionCost = 1
export function scanCost(map: BoardMap) {
  return map.recon?.scanCost ?? scanActionCost
}
export function scanOpens(map: BoardMap) {
  return map.recon?.early ? 1 : 2
}
export const sweeps = {
  focus: { name: '小圈扫描', price: 3, reach: 6 },
  district: { name: '区域扫描', price: 5, reach: 11 },
  wide: { name: '广域扫描', price: 7, reach: 17 },
  line: { name: '线路监听', price: 6, reach: 1 },
} as const
export type SweepKind = keyof typeof sweeps
export const sweepKinds = Object.keys(sweeps) as SweepKind[]
export type EchoKind = 'decoy' | 'ghost' | 'double' | 'handoff'
export interface Echo {
  kind: EchoKind
  station: string
  through: number
  path: string[]
}
export interface ScanOrder {
  center: string
  kind: SweepKind
  line?: string
}
export interface Footprint extends ScanOrder {
  round: number
  radius: number
}
export interface ScanReport extends Footprint {
  hunterId: string
  cost: number
  count: number
  heat?: boolean
  mixed?: boolean
}
export interface PatrolCircle extends Footprint {
  kind: 'focus'
  count: number
}
export interface PatrolFrame {
  round: number
  circles: PatrolCircle[]
}
export interface Intelligence {
  /** Seat observation only. Never persisted or forwarded to another seat. */
  local?: string[]
  energy: number
  next: number
  ready: Record<string, number>
  noise: number
  reports: ScanReport[]
  patrols?: PatrolFrame[]
  /** The hunters' own completed routes this phase. Keep the original counts frozen. */
  checked?: { stops: string[]; arrests: string[] }
  echoes: Echo[]
  intercepted?: Footprint
}
export const newIntel = (map?: BoardMap): Intelligence => ({
  energy: 6,
  next: map ? scanOpens(map) : 2,
  ready: {},
  noise: 0,
  reports: [],
  echoes: [],
})
export function intelView(s: GameState, side: Side): Intelligence {
  const { energy, next, ready, noise, reports, patrols, checked, echoes, intercepted } = s.intel
  return side === 'hunter'
    ? { energy, next, ready, noise, reports, patrols, checked, echoes: [] }
    : { ...newIntel(s.map), echoes, intercepted }
}
export function tickIntel(s: GameState) {
  delete s.intel.checked
  s.intel.energy = Math.min(10, s.intel.energy + 1)
  s.intel.echoes = s.intel.echoes
    .filter((e) => e.through >= s.round)
    .map((e) => (e.path.length ? { ...e, station: e.path[0], path: e.path.slice(1) } : e))
}
export function emitEcho(s: GameState, p: Player, kind: EchoKind) {
  const station = kind === 'handoff' ? (p.visits.at(-1) ?? p.station) : p.station
  const path: string[] = []
  if (kind === 'ghost') {
    const lines = network(s.map).lines.get(station) ?? []
    const line = lines.find((l) => l.id === p.line) ?? lines[0]
    if (line) {
      const i = line.stops.indexOf(station)
      const d = i < line.stops.length / 2 ? 1 : -1
      for (const offset of [2, 4]) {
        const n = i + d * offset
        const idx = line.loop
          ? (n + line.stops.length * 2) % line.stops.length
          : Math.max(0, Math.min(n, line.stops.length - 1))
        path.push(line.stops[idx])
      }
    }
  }
  const echo = { station, kind, path, through: s.round + (kind === 'ghost' ? 2 : kind === 'double' ? 0 : 1) }
  s.intel.echoes = [...s.intel.echoes, echo]
}
// A circle lives in the same 1000 x 740 world coordinates on every device.
// SVG and miniatures project that geometry, never the other way around.
// Fix the scale once per board. Use a neighborhood of 4% on metro-size
// networks and a locally chosen number of stops on smaller rail systems.
// A single stop at the edge of a line can still be isolated.
// The radius is independent of the chosen center and every hidden signal.
function squared(a: Station, b: Station) {
  return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2
}
const scales = new WeakMap<BoardMap, number>()
export function stepLength(map: BoardMap) {
  let scale = scales.get(map)
  if (scale !== undefined) return scale
  const pts = Object.values(map.stations)
  const rank = Math.max(0, (map.compact?.scanStops ?? Math.ceil(pts.length * 0.04)) - 1)
  // Only the nearest 4–19 entries are needed. Reuse this short buffer
  // instead of allocating and sorting a full distance row per center.
  const closest = new Float64Array(rank + 1)
  const spans = pts
    .map((p) => {
      closest.fill(Infinity)
      for (const q of pts) {
        const d = squared(p, q)
        if (d >= closest[rank]) continue
        let j = rank
        while (j > 0 && d < closest[j - 1]) {
          closest[j] = closest[j - 1]
          j--
        }
        closest[j] = d
      }
      return closest[rank]
    })
    .sort((a, b) => a - b)
  scale = Math.max(1, Math.sqrt(spans[Math.floor(pts.length / 2)]) / 8)
  scales.set(map, scale)
  return scale
}
// A corridor is centered on a stop. A symmetric window of radius r holds
// 2r+1 stops, so 4r+2 <= line length keeps at least half the route outside.
// A terminus truncates the window. Never transfer its slack to the other end.
export const maxListenRadius = 5
export function listenLimit(line: Line) {
  if (connector(line.service)) return 0
  return Math.min(maxListenRadius, Math.max(0, Math.floor((line.stops.length - 2) / 4)))
}
export function listenRoute(map: BoardMap, order: ScanOrder) {
  return network(map)
    .lines.get(order.center)
    ?.find((l) => l.id === order.line)
}
export function scanRadius(map: BoardMap, kind: SweepKind, base = map.settings.radius) {
  const span = base + sweeps[kind].reach
  if (kind === 'line') return Math.min(maxListenRadius, span)
  return Math.min(300, Math.round(stepLength(map) * span))
}
export function radiusFor(s: GameState, kind: SweepKind) {
  const p = s.players[s.turn]
  const extra = Math.min(5, (s.mods.radar ?? 0) + (p.role === 'radar' && s.round % 2 === 0 ? 1 : 0))
  const base = Math.max(1, s.settings.radius + extra - Number(s.ops.now?.id === 'fog'))
  return scanRadius(s.map, kind, base)
}
// Read-only public geometry for the lobby. The referee uses exactly the
// same rounded radii and coverage test as the legend shown to both teams.
const medians = new WeakMap<BoardMap, readonly number[]>()
export function typicalScans(map: BoardMap) {
  let result = medians.get(map)
  if (result) return result
  const stops = Object.values(map.stations)
  result = (['focus', 'district', 'wide'] as const).map((kind) => {
    const radius = scanRadius(map, kind)
    const sizes = stops
      .map((center) => {
        let count = 0
        for (const p of stops) if (squared(p, center) <= radius * radius) count++
        return count
      })
      .sort((a, b) => a - b)
    return sizes[Math.floor(sizes.length / 2)]
  })
  medians.set(map, result)
  return result
}
export function price(s: GameState, kind: SweepKind) {
  return sweeps[kind].price + s.intel.noise
}
// Only one hunter can scan per round. The latest receipt identifies a
// committed sweep even after leaving and reopening the route picker.
export function turnSweep(s: GameState) {
  const report = s.intel.reports.at(-1)
  return report?.round === s.round && report.hunterId === s.players[s.turn].id ? report : undefined
}
export function scanBlock(s: GameState, kind: SweepKind = 'focus', center?: string) {
  const p = s.players[s.turn]
  if (p.side !== 'hunter' || !onBoard(p) || s.winner) return '仅巡轨署行动时可用'
  if (s.round < scanOpens(s.map)) return '第 ' + scanOpens(s.map) + ' 轮起开放'
  if (s.round < s.intel.next) return '全队第 ' + s.intel.next + ' 轮可用'
  const ready = s.intel.ready[p.id] ?? 0
  if (ready > s.round) return '本人第 ' + ready + ' 轮可用'
  if (s.phase !== 'move') return '先掷骰，再选择探测'
  if (s.points < scanCost(s.map)) return '需要 ' + scanCost(s.map) + ' 行动点'
  if (s.intel.energy < price(s, kind)) return '情报点不足'
  return center === undefined ? '' : centerBlock(s.map, p, center)
}
export function footprint(s: GameState, order: ScanOrder): Footprint | null {
  if (
    !order ||
    typeof order.center !== 'string' ||
    !Object.hasOwn(s.map.stations, order.center) ||
    !sweepKinds.includes(order.kind)
  )
    return null
  const { center, kind } = order
  const radius = radiusFor(s, kind)
  if (kind === 'line') {
    const route = listenRoute(s.map, order)
    if (!route) return null
    const span = Math.min(radius, listenLimit(route))
    return span ? { center, kind, round: s.round, radius: span, line: route.id } : null
  }
  return { center, kind, round: s.round, radius }
}
export function coverage(map: BoardMap, area: Footprint) {
  const { center, radius } = area
  if (area.kind === 'line') {
    const line = listenRoute(map, area)
    if (!line || !Number.isInteger(radius) || radius < 1) return []
    const span = Math.min(radius, listenLimit(line))
    if (!span) return []
    const n = line.stops.length
    const pivot = network(map).indices.get(line)!.get(center)!
    const result: string[] = []
    // Keep the returned list in actual travel order, including across
    // a loop's seam. Previews and replays can draw this as an open path.
    for (let i = pivot - span; i <= pivot + span; i++) {
      if (line.loop || (i >= 0 && i < n)) result.push(line.stops[(i + n) % n])
    }
    return result
  }
  const origin = map.stations[center]
  return Object.keys(map.stations).filter((n) => squared(map.stations[n], origin) <= radius * radius)
}
// Private referee data. Keep this aggregate in the local post-game replay
// only. It must never travel with a report, a preview or a player prompt.
export function scanBreakdown(s: GameState, area: Footprint) {
  const stations = new Set(coverage(s.map, area))
  let visible = 0,
    cloaked = 0
  for (const p of s.players) {
    if (p.side !== 'runner' || !onBoard(p) || !stations.has(p.station)) continue
    if (p.hidden) cloaked++
    else visible++
  }
  const decoys = s.intel.echoes.filter((e) => stations.has(e.station)).length
  return { visible, cloaked, decoys }
}
// Only the referee reads real positions here, after an irrevocable commitment.
// No ids, per-target coordinates or exact distances appear in a report.
export function resolveSweep(s: GameState, area: Footprint) {
  const issuer = s.players[s.turn]
  const cost = price(s, area.kind)
  const { visible: people, decoys: echoes } = scanBreakdown(s, area)
  const report: ScanReport = { ...area, cost, hunterId: issuer.id, count: people + echoes }
  if (issuer.filter === 'heat') report.heat = people > 0
  if (issuer.filter === 'audit') report.mixed = echoes > 0
  delete issuer.filter
  s.intel.energy -= cost
  s.intel.next = s.round + 2
  s.intel.ready[issuer.id] = s.round + 3
  s.intel.noise = 0
  s.intel.reports = [...s.intel.reports, report]
  issuer.stats.probes++
  issuer.stats.locks += Number(report.count > 0)
  issuer.signal = 0
  return report
}
export function reportText(r: ScanReport, map: BoardMap) {
  const check =
    r.heat !== undefined
      ? r.heat
        ? ' · 有热源'
        : ' · 无可见热源'
      : r.mixed !== undefined
        ? r.mixed
          ? ' · 含假信号'
          : ' · 无假信号'
        : ''
  const method = r.kind === 'line' && r.line ? lineName(r.line, map) + '监听' : sweeps[r.kind].name
  return 'R' + r.round + ' ' + r.center + ' · ' + method + ' · ' + r.count + ' 个信号' + check
}
