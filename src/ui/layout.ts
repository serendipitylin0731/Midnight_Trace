import type { BoardMap, LabelDir, Player } from '../game/types'

export interface Point {
  x: number
  y: number
}
interface Rect extends Point {
  w: number
  h: number
}
interface Label extends Rect {
  font: number
  bold: boolean
}
const dirs: LabelDir[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']
function overlap(a: Rect, b: Rect) {
  return (
    Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
    Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
  )
}
function lineDistance({ x, y }: Point, a: Point, b: Point) {
  const u = b.x - a.x,
    v = b.y - a.y
  const t = Math.min(1, Math.max(0, ((x - a.x) * u + (y - a.y) * v) / (u * u + v * v)))
  return Math.hypot(x - a.x - u * t, y - a.y - v * t)
}
export function getLayout(
  map: BoardMap,
  w: number,
  h: number,
  units: Player[],
  chances: string[],
  z: number,
) {
  const size = Math.min(1.2, Math.max(0.76, Math.min(w / 960, h / 710)))
  const full = map.id.endsWith('-full')
  const k = (size * (full ? Math.min(0.93, 0.52 + z * 0.153) : 1)) / Math.pow(z, full ? 0.87 : 0.76)
  const positions: Record<string, Point> = {}
  const interchange = new Set<string>()
  const used = new Map<string, string>()
  const labels: Record<string, Label> = {}
  const blocks: Rect[] = []
  const stops = Object.keys(map.stations)
  const occupied = units.map((p) => p.station)
  const priority = (n: string) =>
    occupied.includes(n)
      ? 5
      : map.exits.includes(n)
        ? 4
        : chances.includes(n)
          ? 3
          : interchange.has(n)
            ? 2
            : 1
  for (const l of map.lines)
    for (const stop of l.stops) {
      const physical = l.id.replace(/[AB]$/, '')
      if (used.has(stop) && used.get(stop) !== physical) interchange.add(stop)
      used.set(stop, physical)
    }
  const segments: [Point, Point][] = []
  for (const name of stops) {
    const [x, y] = map.stations[name],
      p = { x: (x * w) / 1000, y: w < 680 ? 26 + (y * (h - 50)) / 740 : (y * h) / 740 }
    positions[name] = p
    const r = (priority(name) >= 3 ? 12 : priority(name) === 2 ? 8 : 5) * k
    blocks.push({ x: p.x - r, y: p.y - r, w: 2 * r, h: 2 * r })
    if (occupied.includes(name)) blocks.push({ x: p.x - 34 * k, y: p.y - 97 * k, w: 68 * k, h: 116 * k })
  }
  const numbers: { x: number; y: number; color: string; id: string }[] = []
  for (const line of map.lines) {
    const samples = []
    for (let i = 1; i < line.stops.length + (line.loop ? 1 : 0); i++) {
      const a = positions[line.stops[i - 1]],
        b = positions[line.stops[i % line.stops.length]]
      segments.push([a, b])
      const x = (a.x + b.x) / 2,
        y = (a.y + b.y) / 2
      const room = Math.min(...blocks.map((r) => Math.hypot(x - r.x - r.w / 2, y - r.y - r.h / 2) - r.w / 2))
      samples.push({ x, y, room })
    }
    if ((z <= 1.2 && w < 740) || (full && z < 1.45)) continue
    const best = samples
      .sort((a, b) => b.room - a.room)
      .find((n) => n.room > 12 * k && !numbers.some((o) => Math.hypot(o.x - n.x, o.y - n.y) < 100 * k))
    if (best) {
      numbers.push({ ...best, color: line.color, id: line.id })
      blocks.push({ x: best.x - 11 * k, y: best.y - 10 * k, w: 22 * k, h: 20 * k })
    }
  }
  for (const name of stops.sort((a, b) => priority(b) - priority(a))) {
    const rank = priority(name),
      bold = rank >= 2
    if (
      (rank === 1 && w * z < (full ? 2240 : 820)) ||
      (rank === 2 && w * z < (full ? 1550 : 525)) ||
      (rank === 3 && full && w * z < 1200)
    )
      continue
    const font = (rank === 5 ? 13.4 : rank === 4 ? 13 : rank === 2 ? 12.1 : 11.5) * k
    const tw = font * name.length + 3 * k,
      th = font + 3 * k
    const p = positions[name],
      r = (rank === 4 ? 17 : rank === 3 ? 15 : rank === 5 ? 20 : rank === 2 ? 10 : 8) * k
    const def = map.stations[name][2] || 'n'
    let best: Label | undefined,
      min = Infinity
    const nearby = blocks.filter(
      (b) => Math.abs(b.x - p.x) < tw + 100 * k && Math.abs(b.y - p.y) < th + 80 * k,
    )
    const track = segments.filter(([a, b]) => lineDistance(p, a, b) < tw + 25 * k)
    for (const dir of dirs) {
      const dx = dir.includes('w') ? -1 : dir.includes('e') ? 1 : 0,
        dy = dir.includes('n') ? -1 : dir.includes('s') ? 1 : 0
      if (rank === 5 && dy < 0 && !dx) continue
      const x = p.x + dx * (tw / 2 + (rank === 5 ? 36 * k : (dy ? 0.76 : 1) * r)) - tw / 2
      const y = p.y + dy * (th / 2 + (rank === 5 ? 21 * k : (dx ? 0.76 : 1) * r)) - th / 2
      const box = { x, y, w: tw, h: th, font, bold }
      const off = x < 3 || x + tw > w - 3 || y < 3 || y + th > h - 3
      let score = (off ? 7000 : 0) + (dir === def ? 0 : rank === 5 && dir === 's' ? 0 : dx && dy ? 12 : 10)
      for (const b of nearby) score += (overlap(box, b) * 50) / k / k
      for (const [a, b] of track) {
        for (let i = 0; i < name.length; i++) {
          const d = lineDistance({ x: x + (i + 0.5) * font, y: y + th / 2 }, a, b) / k
          if (d < 8) score += (8 - d) * 2.7
        }
      }
      if (score < min) {
        best = box
        min = score
      }
      if (!score) break
    }
    if (best && (min < 1500 || rank >= 4)) {
      labels[name] = best
      blocks.push(best)
    }
  }
  return { k, positions, segments, labels, interchange, numbers }
}

// Short quadratic corners keep the original station coordinates as the line anchors.
export function trackPath(points: Point[], loop = false) {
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
