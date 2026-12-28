import { network } from './rail'
import { onBoard } from './score'
import type { BoardMap, GameState, Player, Side } from './types'

export const sweeps = {
  focus: { name: '小圈扫描', price: 3, reach: 6 },
  district: { name: '区域扫描', price: 5, reach: 11 },
  wide: { name: '广域扫描', price: 7, reach: 17 },
  line: { name: '线路监听', price: 6, reach: 7 },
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
export interface Intelligence {
  energy: number
  next: number
  ready: Record<string, number>
  noise: number
  reports: ScanReport[]
  echoes: Echo[]
  intercepted?: Footprint
}
export const newIntel = (): Intelligence => ({
  energy: 6,
  next: 2,
  ready: {},
  noise: 0,
  reports: [],
  echoes: [],
})
export function intelView(s: GameState, side: Side): Intelligence {
  const { energy, next, ready, noise, reports, echoes, intercepted } = s.intel
  return side === 'hunter'
    ? { energy, next, ready, noise, reports, echoes: [] }
    : { ...newIntel(), echoes, intercepted }
}
export function tickIntel(s: GameState) {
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
// Fix the scale once per board. The median distance to the nearest 4%
// of stations gives the default small circle its size (eight units).
// The radius is independent of the chosen center and every hidden signal.
const scales = new WeakMap<BoardMap, number>()
export function stepLength(map: BoardMap) {
  let scale = scales.get(map)
  if (scale !== undefined) return scale
  const pts = Object.values(map.stations)
  const rank = Math.max(0, Math.ceil(pts.length * 0.04) - 1)
  const spans = pts
    .map(([x, y]) => pts.map(([a, b]) => (a - x) ** 2 + (b - y) ** 2).sort((a, b) => a - b)[rank])
    .sort((a, b) => a - b)
  scale = Math.max(1, Math.sqrt(spans[Math.floor(pts.length / 2)]) / 8)
  scales.set(map, scale)
  return scale
}
export function radiusFor(s: GameState, kind: SweepKind) {
  const p = s.players[s.turn]
  const extra = Math.min(5, (s.mods.radar ?? 0) + (p.role === 'radar' && s.round % 2 === 0 ? 1 : 0))
  const base = Math.max(1, s.settings.radius + extra - Number(s.ops.now?.id === 'fog'))
  const span = base + sweeps[kind].reach
  return kind === 'line' ? span : Math.min(300, Math.round(stepLength(s.map) * span))
}
export function price(s: GameState, kind: SweepKind) {
  return sweeps[kind].price + s.intel.noise
}
export function scanBlock(s: GameState, kind: SweepKind = 'focus') {
  const p = s.players[s.turn]
  if (p.side !== 'hunter' || s.winner) return '仅追方行动时可用'
  if (s.round === 1) return '第 2 轮起开放'
  if (s.round < s.intel.next) return '全队第 ' + s.intel.next + ' 轮可用'
  const ready = s.intel.ready[p.id] ?? 0
  if (ready > s.round) return '本人第 ' + ready + ' 轮可用'
  if (s.phase !== 'move') return '先掷骰，再选择探测'
  if (s.intel.energy < price(s, kind)) return '情报点不足'
  return ''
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
    const route = network(s.map)
      .lines.get(center)
      ?.find((l) => l.id === order.line)
    return route ? { center, kind, round: s.round, radius, line: route.id } : null
  }
  return { center, kind, round: s.round, radius }
}
export function coverage(map: BoardMap, area: Footprint) {
  const { center, radius } = area
  if (area.kind === 'line') {
    const line = map.lines.find((l) => l.id === area.line)
    if (!line) return []
    const pivot = line.stops.indexOf(center)
    if (pivot < 0) return []
    return line.stops.filter((_, i) => {
      const delta = Math.abs(i - pivot)
      return (line.loop ? Math.min(delta, line.stops.length - delta) : delta) <= radius
    })
  }
  const [cx, cy] = map.stations[center]
  return Object.keys(map.stations).filter((n) => {
    const [x, y] = map.stations[n]
    return (x - cx) ** 2 + (y - cy) ** 2 <= radius * radius
  })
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
export function reportText(r: ScanReport) {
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
  return 'R' + r.round + ' ' + r.center + ' · ' + sweeps[r.kind].name + ' · ' + r.count + ' 个信号' + check
}
