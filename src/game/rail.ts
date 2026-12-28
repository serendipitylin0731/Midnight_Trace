import { passageCost } from '../maps/passages'
import type { BoardMap, Line, Service } from './types'
export const tariffs: Record<Service, { name: string; desc: string; tint: string }> = {
  urban: { name: '地铁', desc: '每站 1 点。', tint: '#b6d0ed' },
  orbit: {
    name: '环线快车',
    desc: '本城环线享受游戏折扣。每连续乘坐 1 至 3 站花费 1 点，4 至 6 站花费 2 点。',
    tint: '#d58bff',
  },
  regional: { name: '市域快线', desc: '同一段每第 3 站免费。', tint: '#62dfb6' },
  airport: { name: '机场快线', desc: '同一段每第 2 站免费。换入加 1 点。', tint: '#91ccff' },
  intercity: { name: '通勤城际', desc: '同一段每第 2 站免费。换入加 1 点。', tint: '#ffbd62' },
  maglev: { name: '磁浮', desc: '本段任意距离只花 1 点。换入加 1 点。', tint: '#ac9aff' },
  tram: { name: '有轨电车', desc: '每站 1 点。换入固定花 1 点。', tint: '#ee8aaa' },
  walk: { name: '站外步行', desc: '走完全段花 2 点，两端不另收换乘费。', tint: '#cad7ea' },
  shuttle: { name: '接驳', desc: '乘坐一次 3 点，进出不另收换乘费。', tint: '#c3daeb' },
}
export function lineName(id: string, map?: BoardMap) {
  const title = map?.lines.find((l) => l.id === id)?.title
  if (title) return title
  if (/^\d+[AB]?$/.test(id))
    return id.replace(/(\d+)([AB])$/, '$1 号线 $2 支') + (id.match(/[AB]$/) ? '' : ' 号线')
  return (
    (
      {
        首机: '首都机场线',
        大兴: '大兴机场线',
        机场: '市域机场线',
        '14支': '14 号线支线',
        '2/8': '2 / 8 号线',
      } as Record<string, string>
    )[id] ?? id + '线'
  )
}
export function baseLine(id: string) {
  return id.replace(/^(\d+)[AB]$/, '$1')
}
export function sameLine(a: string, b: string) {
  return a === b || baseLine(a) === baseLine(b)
}
type Network = {
  lines: Map<string, Line[]>
  services: Map<string, Service>
  hubs: Set<string>
  adjacent: Map<string, Set<string>>
  distances: Map<string, Map<string, number>>
  indices: Map<Line, Map<string, number>>
}
const networks = new WeakMap<BoardMap, Network>()
export function network(map: BoardMap): Network {
  const hit = networks.get(map)
  if (hit) return hit
  const lines = new Map<string, Line[]>(),
    services = new Map<string, Service>(),
    hubs = new Set<string>()
  const adjacent = new Map<string, Set<string>>(),
    indices = new Map<Line, Map<string, number>>()
  for (const line of map.lines) {
    const stops = line.stops
    services.set(line.id, line.service ?? 'urban')
    indices.set(line, new Map(stops.map((n, i) => [n, i])))
    for (const [i, n] of stops.entries()) {
      if (!lines.has(n)) {
        lines.set(n, [])
        adjacent.set(n, new Set())
      }
      const local = lines.get(n)!
      if (local.length && !sameLine(local[0].id, line.id)) hubs.add(n)
      local.push(line)
      const a = adjacent.get(n)!
      if (i > 0 || line.loop) a.add(stops[(i - 1 + stops.length) % stops.length])
      if (i + 1 < stops.length || line.loop) a.add(stops[(i + 1) % stops.length])
    }
  }
  const graph = { lines, services, hubs, adjacent, indices, distances: new Map() }
  networks.set(map, graph)
  return graph
}
export function isInterchange(map: BoardMap, station: string) {
  return network(map).hubs.has(station)
}
export function distances(map: BoardMap, from: string) {
  const g = network(map)
  let lengths = g.distances.get(from)
  if (!lengths) {
    lengths = new Map([[from, 0]])
    const queue = [from]
    for (let i = 0; i < queue.length; i++) {
      const d = lengths.get(queue[i])! + 1
      for (const next of g.adjacent.get(queue[i]) ?? [])
        if (!lengths.has(next)) {
          lengths.set(next, d)
          queue.push(next)
        }
    }
    g.distances.set(from, lengths)
  }
  return lengths
}
export function distance(map: BoardMap, from: string, to: string) {
  return distances(map, from).get(to) ?? Infinity
}
export const connector = (s?: Service) => s === 'walk' || s === 'shuttle'
export const fast = (s?: Service) => s === 'airport' || s === 'intercity' || s === 'maglev'
export function changeFare(map: BoardMap, station: string, from: string | null, to: string, modifier = 0) {
  if (!from || sameLine(from, to)) return 0
  const services = network(map).services
  const service = services.get(to)
  if (connector(service) || connector(services.get(from))) return 0
  const cost = passageCost(map.name, station, baseLine(from), baseLine(to)) ?? map.stations[station]?.[3] ?? 1
  const standard = service === 'tram' ? 1 : Math.max(1, cost + modifier) + (fast(service) ? 1 : 0)
  return Math.max(0, standard - Number(map.mode === 'express'))
}
export function rideFare(service: Service = 'urban', steps = 1) {
  if (!steps) return 0
  if (service === 'maglev') return 1
  if (service === 'orbit') return Math.ceil(steps / 3)
  if (fast(service)) return Math.ceil(steps / 2)
  if (service === 'regional') return steps - Math.floor(steps / 3)
  if (service === 'walk') return steps * 2
  if (service === 'shuttle') return steps * 3
  return steps
}
export const bearingNames = ['东', '东南', '南', '西南', '西', '西北', '北', '东北']
export function bearing(map: BoardMap, from: string, to: string) {
  const [x, y] = map.stations[from],
    [a, b] = map.stations[to]
  return (Math.round((Math.atan2(b - y, a - x) * 4) / Math.PI) + 8) % 8
}
