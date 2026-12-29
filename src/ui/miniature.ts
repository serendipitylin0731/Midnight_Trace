import type { BoardMap } from '../game/types'
import type { District } from './districts'

// In the small illustrated preview a tower can disappear under a busy
// interchange. Rasterize the tracks into a coarse occupancy grid, then look
// for a clear space for the skyline. Preserve the actual network coordinates.
export function placeLandmark(map: BoardMap, district: District): District {
  const [kind, homeX, homeY] = district.landmark
  const stations = Object.values(map.stations),
    xs = stations.map((p) => p[0]),
    ys = stations.map((p) => p[1])
  const left = Math.min(...xs),
    top = Math.min(...ys),
    w = Math.max(...xs) - left,
    h = Math.max(...ys) - top
  const cols = 101,
    rows = 75
  const cells = new Uint16Array(cols * rows)
  for (const { stops, loop } of map.lines) {
    for (let i = 1; i < stops.length + Number(!!loop); i++) {
      const [ax, ay] = map.stations[stops[i - 1]],
        [bx, by] = map.stations[stops[i % stops.length]]
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 5))
      for (let j = 0; j <= steps; j++) {
        const x = Math.round((ax + ((bx - ax) * j) / steps) / 10)
        const y = Math.round((ay + ((by - ay) * j) / steps) / 10)
        cells[y * cols + x] = 1
      }
    }
  }
  for (let y = 0; y < rows; y++)
    for (let x = 0, sum = 0; x < cols; x++) {
      const i = y * cols + x
      sum += cells[i]
      cells[i] = sum + (y ? cells[i - cols] : 0)
    }
  const count = (x: number, y: number) => cells[Math.floor(y / 10) * cols + Math.floor(x / 10)] ?? 0
  let best = Infinity,
    landmark = district.landmark
  const multiplier = kind === 'pearl' ? 1.44 : 1.62
  for (const scale of [multiplier, multiplier * 0.8, 1]) {
    const a = 75 * scale,
      b = (kind === 'pearl' ? 112 : 75) * scale
    const t = 115 * scale,
      d = (kind === 'pearl' ? 54 : 34) * scale
    for (let y = top + t; y <= top + h - d; y += 10)
      for (let x = left + a; x <= left + w - b; x += 10) {
        const hits = count(x + b, y + d) - count(x - a, y + d) - count(x + b, y - t) + count(x - a, y - t)
        const underTools = x - a < left + 0.34 * w && y + d > top + 0.78 * h
        const score =
          hits * 1000 + (underTools ? 950 : 0) + Math.hypot(x - homeX, y - homeY) + (multiplier - scale) * 630
        if (score < best) {
          best = score
          landmark = [kind, Math.round(x), Math.round(y), Math.round(scale * 100)]
        }
      }
  }
  return { ...district, landmark }
}
