import { baseLine, lineName, network, rideFare, tariffs } from '../game/rail'
import type { BoardMap, Line } from '../game/types'

export function stationCaption(n: string) {
  return n.replace('一大会址·', '').replace('(原东昌路)', '').replace('浦东1号2号航站楼', '浦东机场')
}
function normalize(text: string) {
  return text
    .normalize('NFKC')
    .toUpperCase()
    .replace(/[\s·.()（）－\-]/g, '')
}
function stationKeys(n: string) {
  return [...new Set([normalize(n), normalize(stationCaption(n)), normalize(n).replace(/航站楼/g, '')])]
}
// Former names and local platform names should point to the existing stop.
const aliases: Record<string, Record<string, string[]>> = {
  苏州: { 苏州乐园: ['阳山南'] },
  南京: { 友谊街: ['友谊桥'] },
  重庆: { 璧山: ['1号地铁站', '一号地铁站'] },
  武汉: { 汤逊湖: ['城铁汤逊湖'] },
}
const register = new WeakMap<BoardMap, ReturnType<typeof index>>()
export function clearSearchIndex(map: BoardMap) {
  register.delete(map)
}
function index(m: BoardMap) {
  const station = new Map(Object.keys(m.stations).map((n) => [n, stationKeys(n)]))
  for (const [name, other] of Object.entries(aliases[m.name] ?? {}))
    station.get(name)?.push(...other.map(normalize))
  const routes = m.lines.map((l) => {
    const type = tariffs[l.service ?? 'urban'].name
    return {
      line: l,
      terms: [l.id, lineName(l.id, m), baseLine(l.id) + '号线', type, l.loop ? '环线' : ''].map(normalize),
    }
  })
  return { station, routes }
}
function lookup(m: BoardMap) {
  const prior = register.get(m)
  if (prior) return prior
  const page = index(m)
  register.set(m, page)
  return page
}
export function findStops(map: BoardMap, q: string) {
  const query = normalize(q)
  if (!query) return []
  const exact: string[] = [],
    start: string[] = [],
    contains: string[] = []
  for (const [name, keys] of lookup(map).station) {
    if (keys.includes(query)) exact.push(name)
    else if (keys.some((n) => n.startsWith(query))) start.push(name)
    else if (keys.some((n) => n.includes(query))) contains.push(name)
  }
  return [...exact, ...start, ...contains]
}
export function findLines(map: BoardMap, q: string) {
  const query = normalize(q)
  if (!query) return map.lines
  const byStop = new Set(findStops(map, q).flatMap((n) => network(map).lines.get(n) ?? []))
  const first: Line[] = [],
    rest: Line[] = []
  for (const { line, terms } of lookup(map).routes) {
    if (terms.includes(query)) first.push(line)
    else if (byStop.has(line) || terms.some((t) => t.includes(query))) rest.push(line)
  }
  return [...first, ...rest]
}
export function routeRows(line: Line, origin: string, reverse: boolean) {
  const stops = reverse ? [...line.stops].reverse() : line.stops
  const i = Math.max(0, stops.indexOf(origin))
  const list = line.loop ? [...stops.slice(i), ...stops.slice(0, i)] : stops
  return list.map((station, k) => {
    const hops = line.loop ? k : Math.abs(k - i)
    return { station, hops, cost: rideFare(line.service, hops) }
  })
}

// Jump to the best station match for a stop search. A route number should
// keep the rider's original starting point even when it appears in a name.
export function searchOrigin(map: BoardMap, line: Line, q: string, fallback: string) {
  const query = normalize(q)
  if (!query || [line.id, lineName(line.id, map), baseLine(line.id) + '号线'].map(normalize).includes(query))
    return fallback
  return findStops(map, q).find((n) => line.stops.includes(n)) ?? fallback
}

// Shared branches may call at dozens of the same platforms. Only the fork
// needs an extra tag while the two directions and fares remain identical.
export function isBranchTransfer(from: Line, to: Line, station: string) {
  if (baseLine(from.id) !== baseLine(to.id) || from.service !== to.service) return true
  function neighbors(line: Line) {
    const i = line.stops.indexOf(station)
    return [line.stops[i - 1], line.stops[i + 1]].filter(Boolean)
  }
  const a = neighbors(from),
    b = neighbors(to)
  return b.some((n) => !a.includes(n))
}
