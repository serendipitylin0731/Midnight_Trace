import { network } from '../game/rail'
import type { BoardMap, LabelDir, Player } from '../game/types'
import { stationCaption } from './lineIndex'

export interface Point {
  x: number
  y: number
}
interface Rect extends Point {
  w: number
  h: number
}
interface Badge extends Point {
  color: string
  id: string
  width: number
}
// Measure once in the same units as the SVG badge. A branch like 11A
// needs more room than 1, and short CJK service names use full-width glyphs.
function badgeWidth(id: string) {
  let width = 7
  for (const c of id) width += /[0-9]/.test(c) ? 6.8 : /[A-Z]/.test(c) ? 8.7 : c === '/' ? 4 : 11.8
  return Math.max(18, Math.ceil(width))
}
interface Label extends Rect {
  font: number
  bold: boolean
  leader?: Point
}
const dirs: LabelDir[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']
const calloutDistances = [28, 43, 60, 84]
const reachableDistances = [24, 36]
export function overlap(a: Rect, b: Rect) {
  return (
    Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
    Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
  )
}
// Character names are HTML overlays with a fixed font size. Avoid other
// pawns and public objectives in screen space, preferring the active seat.
// Callers pass visible occupants only so fog cannot move a name tag.
export function pawnTags(
  units: Player[],
  screen: Record<string, Point>,
  focus: string,
  human: boolean,
  scale: number,
  w: number,
  h: number,
  objectives: string[],
  name: (p: Player) => string,
  keepClear: Rect[] = [],
  focusOnly = false,
) {
  const reserved = keepClear.slice()
  for (const n of objectives) reserved.push({ x: screen[n].x - 12, y: screen[n].y - 12, w: 24, h: 24 })
  for (const p of units) {
    const pt = screen[p.station]
    reserved.push({ x: pt.x - 23 * scale, y: pt.y - 65 * scale, w: 46 * scale, h: 78 * scale })
  }
  const tags: { p: Player; left: number; top: number; side: -1 | 0 | 1; rect: Rect }[] = []
  const order = units.slice().sort((a, b) => Number(b.id === focus) - Number(a.id === focus))
  for (const p of order) {
    const { x, y } = screen[p.station]
    if (x < 12 || x > w - 12 || y < 15 || y > h) continue
    const own = p.id === focus
    if (focusOnly && !own) continue
    const width = 22 + name(p).length * 12 + (human && own ? 22 : 0),
      height = 25
    for (const side of [0, 1, -1] as const) {
      const left = x + side * (30 * scale + width / 2)
      const top = y - (side ? 28 : own ? 82 : 71) * scale
      const rect = { x: left - width / 2, y: top - height, w: width, h: height }
      if (rect.x < 2 || rect.x + width > w - 2 || rect.y < 2 || reserved.some((b) => overlap(b, rect) > 0))
        continue
      tags.push({ p, left, top, side, rect })
      reserved.push(rect)
      break
    }
  }
  return tags
}
function lineDistance({ x, y }: Point, a: Point, b: Point) {
  const u = b.x - a.x,
    v = b.y - a.y
  const t = Math.min(1, Math.max(0, ((x - a.x) * u + (y - a.y) * v) / (u * u + v * v || 1)))
  return Math.sqrt((x - a.x - u * t) ** 2 + (y - a.y - v * t) ** 2)
}
// The static station positions and segment index are shared across turns.
// Keep one viewport per map so repeated window resizes cannot grow the cache.
class TileIndex<T> {
  private tiles = new Map<number, T[]>()
  private each(box: Rect, fn: (key: number) => void) {
    const left = Math.floor(box.x / 32),
      top = Math.floor(box.y / 32)
    const right = Math.floor((box.x + box.w) / 32),
      bottom = Math.floor((box.y + box.h) / 32)
    for (let i = left; i <= right; i++) for (let j = top; j <= bottom; j++) fn(i * 65536 + j)
  }
  add(box: Rect, value: T) {
    this.each(box, (key) => {
      const list = this.tiles.get(key)
      if (list) list.push(value)
      else this.tiles.set(key, [value])
    })
  }
  around(p: Point, w: number, h = w) {
    const result = new Set<T>()
    this.each({ x: p.x - w, y: p.y - h, w: w * 2, h: h * 2 }, (key) => {
      const list = this.tiles.get(key)
      if (list) for (const v of list) result.add(v)
    })
    return result
  }
}
type Segment = [Point, Point]
const cache = new WeakMap<BoardMap, ReturnType<typeof geometry>>()
export function clearLayout(map: BoardMap) {
  cache.delete(map)
}
// Reserve the toolbar and legend at overview scale on small networks.
// Buildings, sprites, hit targets and the minimap use the same projection.
export function boardFrame(map: BoardMap, w: number, h: number) {
  const narrow = w < 680
  const top = map.compact ? Math.min(h * 0.136, narrow ? 50 : 66) : narrow ? 26 : 0
  const bottom = map.compact ? Math.min(h * 0.131, narrow ? 49 : 66) : narrow ? 24 : 0
  const right = map.compact ? Math.min(w * 0.075, narrow ? 26 : 46) : 0
  // The station grid is 1000 × 740 with a shallow isometric pitch. Allow
  // streets to extend into wide margins instead of flattening the rail network.
  const height = Math.max(1, h - top - bottom)
  const width = Math.min(w - right, height * 1.82)
  return { x: (w - right - width) / 2, y: top, w: width, h: height }
}
function geometry(map: BoardMap, w: number, h: number) {
  const positions: Record<string, Point> = {}
  const stops = Object.keys(map.stations)
  const frame = boardFrame(map, w, h)
  for (const name of stops) {
    const [x, y] = map.stations[name]
    positions[name] = { x: frame.x + (x * frame.w) / 1000, y: frame.y + (y * frame.h) / 740 }
  }
  const segments: Segment[] = []
  const index = new TileIndex<Segment>()
  const midpoints = map.lines.map((l) => {
    const mids: Point[] = []
    for (let i = 1; i < l.stops.length + Number(!!l.loop); i++) {
      const a = positions[l.stops[i - 1]],
        b = positions[l.stops[i % l.stops.length]]
      const link: Segment = [a, b]
      segments.push(link)
      index.add(
        { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) },
        link,
      )
      mids.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
    }
    return mids
  })
  return { w, h, positions, segments, index, midpoints, stops }
}

export function getLayout(
  map: BoardMap,
  w: number,
  h: number,
  units: Player[],
  chances: string[],
  z: number,
  exits = map.exits,
  activeLine = '',
  measured = true,
  reachable: string[] = [],
  target = '',
) {
  const size = Math.min(1.2, Math.max(0.76, Math.min(w / 960, h / 710)))
  const full = !!map.deployment && !map.compact
  const k =
    (size * (full ? Math.min(0.93, 0.52 + z * 0.153) : map.compact ? Math.min(0.98, 0.765 + z * 0.095) : 1)) /
    Math.pow(z, full ? 0.87 : map.compact ? 0.88 : 0.76)
  // Keep pawns in screen units while the rail network scales underneath.
  // Use the same projection for the painter, hit areas and label clearance.
  const short = h < 410 || w < 840
  const moving = reachable.length > 0
  const floor = Math.min(0.82, Math.max(0.58, 0.45 + h / 2000))
  const modelScale = Math.max(floor * (moving ? 0.87 : 1), Math.min(1.26, k * z) * (moving ? 0.8 : 1))
  const pawn = modelScale / z
  let page = cache.get(map)
  if (!page || page.w !== w || page.h !== h) {
    page = geometry(map, w, h)
    cache.set(map, page)
  }
  const { positions, segments, index, midpoints, stops } = page
  const interchange = network(map).hubs
  const labels: Record<string, Label> = {}
  const numbers: Badge[] = []
  // The first layout pass only measures the pane. Packing every station label
  // for the temporary reference size would block the real first frame.
  if (!measured) return { k, modelScale, positions, segments, labels, interchange, numbers }
  // In crowded areas allow the outer text halo to brush an ordinary stop
  // before ever covering the name of a neighbouring station or a pawn.
  type Block = Rect & { minor?: boolean }
  const blocks = new TileIndex<Block>()
  const insert = (r: Block) => blocks.add(r, r)
  // The overview is centred and cannot be panned away from its controls.
  const edge = map.compact && z === 1 ? Math.min(h * 0.12, w < 680 ? 40 : 60) : 3
  if (z === 1 && !map.compact) {
    insert({ x: 0, y: 0, w: short ? 240 : 358, h: short ? 54 : 62 })
    insert({ x: 0, y: h - (short ? 50 : 62), w: short ? 140 : 516, h: 62 })
  }
  const occupied = new Set(units.map((p) => p.station))
  const priority = new Set(reachable)
  const selected = new Set(activeLine ? map.lines.find((l) => l.id === activeLine)?.stops : [])
  const specials = new Set(exits),
    loot = new Set(chances)
  const grouped: string[][] = Array.from({ length: 7 }, () => [])
  for (const name of stops) {
    const p = positions[name]
    const rank = occupied.has(name)
      ? 6
      : specials.has(name) || name === target
        ? 5
        : priority.has(name)
          ? 4
          : loot.has(name)
            ? 3
            : interchange.has(name)
              ? 2
              : 1
    if (selected.has(name) && rank < 4) grouped[3].unshift(name)
    else grouped[rank].push(name)
    const r = (specials.has(name) ? 16 : rank >= 3 ? 12 : rank === 2 ? 8 : 5) * k
    insert({ x: p.x - r, y: p.y - r, w: 2 * r, h: 2 * r, minor: rank < 3 })
    if (rank === 6) insert({ x: p.x - 33 * pawn, y: p.y - 77 * pawn, w: 66 * pawn, h: 97 * pawn })
  }
  function addBadges() {
    if ((z <= 1.2 && w < 740) || (full && z < 1.45)) return
    for (const [i, line] of map.lines.entries()) {
      const width = badgeWidth(line.id)
      const hw = (width / 2 + 1.5) * k,
        hh = 9.5 * k
      let best: Point | undefined,
        space = 0
      for (const mid of midpoints[i]) {
        const { x, y } = mid
        let room = 75 * k
        for (const b of blocks.around(mid, room + hw, room + hh)) {
          // Separation of the two rectangles. A tall pawn and a long
          // horizontal route tag should not be treated as circles.
          const dx = Math.abs(x - b.x - b.w / 2) - b.w / 2 - hw
          const dy = Math.abs(y - b.y - b.h / 2) - b.h / 2 - hh
          room = Math.min(room, Math.max(dx, dy))
          if (room <= space) break
        }
        if (room > space && !numbers.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < 10000 * k * k)) {
          space = room
          best = mid
        }
      }
      if (best) {
        numbers.push({ ...best, color: line.color, id: line.id, width })
        insert({ x: best.x - hw, y: best.y - hh, w: 2 * hw, h: 2 * hh })
      }
    }
  }
  for (let rank = 6; rank >= 1; rank--) {
    // Occupied stops and public objectives get first choice of placement.
    if (rank === 3) addBadges()
    const bold = rank >= 2
    const important = rank >= 5
    const occupiedStop = rank === 6
    // Show sparse transfer stations even on the overview. Ordinary stops
    // fill spare space progressively without shrinking the text to fit.
    if (rank === 1 && w * z < (full ? 1510 : 680)) continue
    for (const name of grouped[rank]) {
      if (rank === 3 && full && w * z < 1500 && !selected.has(name)) continue
      const emphasis = rank >= 4 || selected.has(name)
      const pixels = (short ? 11 : 12) + (emphasis ? 2 : rank === 2 ? 0.5 : 0)
      const font = Math.max(pixels / z, (emphasis ? 13.4 : rank === 2 ? 12.1 : 11.5) * k)
      const count = stationCaption(name).length
      const tw = font * count + Math.max(3 * k, (important ? 7 : 3) / z),
        th = font + Math.max(3 * k, (important ? 4 : 3) / z)
      const p = positions[name],
        r = (rank >= 4 ? 19 : rank === 3 ? 15 : rank === 2 ? 10 : 8) * k
      const def = map.stations[name][2] || 'n'
      let best: Label | undefined,
        min = Infinity
      const offsets = important ? calloutDistances : reachableDistances
      const reach = rank >= 4 ? Math.max(offsets.at(-1)! / z, 35 * pawn) : 20 * k
      const nearby = blocks.around(p, tw + reach, th + reach)
      const track = [...index.around(p, tw + 42 * k, th + 32 * k)].filter(
        ([a, b]) => lineDistance(p, a, b) < tw + 32 * k,
      )
      function consider(x: number, y: number, penalty: number, link = false) {
        const box: Label = { x, y, w: tw, h: th, font, bold }
        if (x < 3 || x + tw > w - 3 || y < edge || y + th > h - edge) return
        let score = penalty
        for (const b of nearby) {
          const area = overlap(box, b)
          if (area > 0.00001) {
            const covered = area / (b.w * b.h)
            score += b.minor && rank >= 4 ? 220 + covered * 1700 : 3000 + (area * 50) / k / k
          }
          if (score >= min || (score >= 1500 && !important)) return
        }
        for (const [a, b] of track) {
          for (let i = 0; i < count; i++) {
            const d = lineDistance({ x: x + (i + 0.5) * font, y: y + th / 2 }, a, b) / k
            if (d < 8) score += (8 - d) * 2.7
          }
        }
        if (score < min) {
          if (link)
            box.leader = { x: Math.max(x, Math.min(x + tw, p.x)), y: Math.max(y, Math.min(y + th, p.y)) }
          best = box
          min = score
        }
      }
      for (const dir of dirs) {
        const dx = dir.includes('w') ? -1 : dir.includes('e') ? 1 : 0,
          dy = dir.includes('n') ? -1 : dir.includes('s') ? 1 : 0
        if (occupiedStop && dy < 0 && !dx) continue
        const x = p.x + dx * (tw / 2 + (occupiedStop ? 35 * pawn : (dy ? 0.76 : 1) * r)) - tw / 2
        const y = p.y + dy * (th / 2 + (occupiedStop ? 22 * pawn : (dx ? 0.76 : 1) * r)) - th / 2
        consider(x, y, dir === def || (occupiedStop && dir === 's') ? 0 : dx && dy ? 12 : 10)
        if (!min) break
      }
      // In a crowded junction a centered label can collide at either end.
      // Slide along its baseline while keeping the station under the text.
      if (min >= 1500 && (rank >= 4 || w * z >= 2240)) {
        const gap = occupiedStop ? 22 * pawn : r
        for (const ratio of [0.25, 0.75, 0.1, 0.9]) {
          if (!occupiedStop) consider(p.x - tw * ratio, p.y - gap - th, 15)
          consider(p.x - tw * ratio, p.y + gap, 15)
        }
      }
      if (rank >= 4 && min >= 220) {
        for (const distance of offsets) {
          for (let i = 0; i < 12; i++) {
            const angle = (Math.PI * i) / 6
            const dx = Math.cos(angle),
              dy = Math.sin(angle)
            consider(
              p.x + dx * (distance / z + tw / 2) - tw / 2,
              p.y + dy * (distance / z + th / 2) - th / 2,
              40 + distance,
              true,
            )
          }
          if (min < 220) break
        }
      }
      if (best && (min < 1500 || important)) {
        labels[name] = best
        insert(best)
      }
    }
  }
  return { k, modelScale, positions, segments, labels, interchange, numbers }
}

// Short quadratic corners keep the original station coordinates as the line anchors.
export function trackPath(points: Point[], loop = false) {
  if (points.length < 2) return points.length ? 'M' + points[0].x + ' ' + points[0].y : ''
  const pts = loop ? [points[points.length - 1], ...points, points[0]] : points
  const mid = (a: Point, b: Point, t = 0.5) => [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t].join(' ')
  let d = 'M' + mid(pts[0], pts[1], loop ? 0.5 : 0)
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1],
      b = pts[i],
      c = pts[i + 1]
    const bend = (o: Point) => Math.min(0.25, 5 / Math.hypot(o.x - b.x, o.y - b.y))
    d += 'L' + mid(b, a, bend(a)) + 'Q' + b.x + ' ' + b.y + ' ' + mid(b, c, bend(c))
  }
  return d + (loop ? 'Z' : 'L' + mid(pts.at(-1)!, pts.at(-2)!, 0))
}
