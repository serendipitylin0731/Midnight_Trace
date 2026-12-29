import type { BoardMap } from '../game/types'
import type { District } from './districts'

// All distances use the 1000 × 740 station plane. The lots are immutable;
// zoom, line filters and the visibility of an opponent never move a building.
export interface Lot {
  x: number
  y: number
  w: number
  d: number
  h: number
  row: number
  seed: number
}
interface Box {
  left: number
  top: number
  right: number
  bottom: number
}
function intersects(a: Box, b: Box) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
}
export function landmarkBox([kind, x, y, h]: District['landmark']): Box {
  // Include the plaza, spire and, on the riverfront, the neighbouring towers.
  const u = h / 100
  const side = kind === 'shell' || kind === 'terrace' ? 77 : 62
  return {
    left: x - side * u,
    top: y - (kind === 'shell' ? 76 : 112) * u,
    right: x + (kind === 'pearl' ? 103 : side) * u,
    bottom: y + (kind === 'pearl' ? 47 : kind === 'terrace' ? 32 : 27) * u,
  }
}
export const lotBox = ({ x, y, w, d, h }: Lot): Box => ({
  left: x - w,
  right: x + w,
  top: y - h - (!h ? 10 : h > 24 ? 11 : d),
  bottom: y + d,
})

// The rail and water reservation maps become integral images. A query includes
// the complete projected silhouette from base to aerial, not just the land lot.
const cell = 3
const north = 198
const rows = 390
function clearance(columns: number, west: number) {
  const stride = columns + 1
  const cells = new Uint32Array((rows + 1) * stride)
  const x = (v: number) => Math.max(0, Math.min(columns, Math.floor((v + west) / cell)))
  const y = (v: number) => Math.max(0, Math.min(rows, Math.floor((v + north) / cell)))
  const mark = (cx: number, cy: number, r: number) => {
    const a = x(cx - r),
      b = Math.min(columns, x(cx + r) + 1)
    for (let j = y(cy - r), end = Math.min(rows, y(cy + r) + 1); j < end; j++) {
      const i = (j + 1) * stride + 1
      cells.fill(1, i + a, i + b)
    }
  }
  function sum() {
    for (let j = 1; j <= rows; j++) {
      let row = 0
      for (let i = j * stride + 1, last = i + columns; i < last; i++) {
        row += cells[i]
        cells[i] = cells[i - stride] + row
      }
    }
    return (box: Box) => {
      const a = x(box.left),
        b = Math.min(columns, x(box.right) + 1)
      const t = y(box.top) * stride,
        d = Math.min(rows, y(box.bottom) + 1) * stride
      return cells[d + b] - cells[t + b] - cells[d + a] + cells[t + a]
    }
  }
  return { mark, sum, cells, stride }
}
function waterMask(district: District) {
  // Reuse the exact SVG curves for rivers, inlets and bridges, on a small
  // detached raster. Only one readback on initial layout, no per-frame tests.
  // A constant canvas keeps curve rasterization identical after resizing.
  if (typeof document === 'undefined' || typeof Path2D === 'undefined') return () => 0
  const west = 1650
  const columns = Math.ceil((1000 + 2 * west) / cell)
  const water = clearance(columns, west)
  const raster = document.createElement('canvas')
  raster.width = columns
  raster.height = rows
  const ctx = raster.getContext('2d', { willReadFrequently: true })
  if (ctx) {
    ctx.setTransform(1 / cell, 0, 0, 1 / cell, west / cell, north / cell)
    ctx.lineJoin = 'round'
    ctx.lineWidth = district.span + 5
    ctx.stroke(new Path2D(district.water))
    if (district.branch) {
      ctx.lineWidth = district.span * 0.58 + 2
      ctx.stroke(new Path2D(district.branch))
    }
    if (district.inlet) ctx.fill(new Path2D(district.inlet))
    for (const [cx, cy, a, radius = district.span * 1.6] of district.bridge ?? []) {
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate((a * Math.PI) / 180)
      ctx.fillRect(-radius, -10, radius * 2, 15)
      ctx.restore()
    }
    const data = ctx.getImageData(0, 0, columns, rows).data
    for (let j = 0; j < rows; j++) {
      const row = (j + 1) * water.stride + 1
      for (let i = 0; i < columns; i++) if (data[(columns * j + i) * 4 + 3]) water.cells[row + i] = 1
    }
  }
  return water.sum()
}
function transitMask(map: BoardMap, radius: number) {
  // Round corners stay within five pixels of a station. Reserve extra space
  // for the station plate and for the viaduct side below each line.
  const rail = clearance(352, 27)

  for (const [x, y] of Object.values(map.stations)) rail.mark(x, y, radius + 4)
  for (const line of map.lines) {
    for (let j = 1; j < line.stops.length + Number(!!line.loop); j++) {
      const [x, y] = map.stations[line.stops[j - 1]]
      const [u, v] = map.stations[line.stops[j % line.stops.length]]
      const steps = Math.ceil(Math.max(Math.abs(u - x), Math.abs(v - y)) / cell)
      for (let s = 1; s < steps; s++)
        rail.mark(x + ((u - x) * s) / steps, y + 1 + ((v - y) * s) / steps, radius)
    }
  }
  return rail.sum()
}
function site(district: District, blocked: (box: Box) => number, water: (box: Box) => number) {
  const [kind, homeX, homeY, original] = district.landmark
  let best = Infinity,
    landmark = district.landmark
  // Larger silhouettes can move a few blocks. Aim for a site near the
  // original waterfront, with dry land under the foot of the monument.
  const size = Math.max(80, original + 33)
  for (let h = size; h >= 35; h -= 8) {
    const loss = (size - h) * 3
    if (loss >= best) break
    for (let y = 70; y <= 680; y += 9) {
      for (let x = 48; x <= 950; x += 9) {
        const distance = Math.hypot(homeX - x, homeY - y)
        if (distance + loss >= best) continue
        const candidate: District['landmark'] = [kind, x, y, h]
        const box = landmarkBox(candidate)
        if (box.left < 14 || box.right > 986 || box.top < 24 || box.bottom > 716) continue
        const edge =
          (box.left < 224 && box.top < 110) ||
          (box.left < 314 && box.bottom > 640) ||
          (box.right > 795 && box.bottom > 530)
        const stage = { ...box, top: y - h * 0.12 }
        const score = distance + loss + (edge ? 76 : 0) + blocked(box) * 10000 + water(stage) * 600
        if (score < best) {
          best = score
          landmark = candidate
        }
      }
    }
  }
  return landmark
}

function seedFor(col: number, row: number, key: number) {
  let v = Math.imul(col, 0x4936153d) ^ Math.imul(row, 0x1346a3e1) ^ key
  v = Math.imul(v ^ (v >>> 16), 0x7feb352d)
  v = Math.imul(v ^ (v >>> 15), 0x846ca68b)
  return (v ^ (v >>> 16)) >>> 0
}
export function planDistrict(map: BoardMap, base: District, margin: number, sparse = false, inset = false) {
  const blocked = transitMask(map, map.compact ? 10 : 7)
  const infill = sparse ? undefined : transitMask(map, 2.75)
  const wet = waterMask(base)
  const landmark = sparse ? base.landmark : site(base, blocked, wet)
  const plaza = landmarkBox(landmark)
  const lots: Lot[] = []
  const lanes: Lot[] = []
  const key = base.landmark[1] * 271 + base.landmark[2]
  // Keep a row of roofs outside the lower edge. Compact boards and narrow
  // screens have extra space above and below the station plane.
  const padding = inset ? 8 : 0
  for (let row = -padding; row <= 42 + padding; row++) {
    if (row % 13 === 0) continue
    const y = row * 19
    for (let col = Math.floor(-margin / 38); col <= (1000 + margin) / 38; col++) {
      const x = col * 38 + (row % 2 ? 19 : 0) + 3
      if (col % 7 === 0) continue
      const seed = seedFor(col, row, key)
      let state = seed
      const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
      const remote = x < 0 || x > 1000 || y < 0 || y > 740
      const urban = base.highlights.some(([a, b]) => (a - x) ** 2 + (b - y) ** 2 < 116 ** 2)
      // Outlying blocks alternate quiet courtyards and clusters of housing.
      // The central business districts stay taller and denser near the lines.
      const courtyard = seedFor(Math.floor(col / 3), Math.floor(row / 4), key) % 4 === 0
      if (rand() < (sparse ? 0.76 : urban ? 0.05 : courtyard ? 0.72 : remote ? 0.45 : 0.17)) continue
      const width = Math.round(9 + rand() * 7)
      const height =
        rand() < (courtyard ? 0.46 : 0.08)
          ? 0
          : Math.floor(5 + rand() ** 1.32 * (urban ? 63 : remote ? 25 : 38))
      // Try narrower infill lots and a lower roof before giving up a parcel.
      // No clipping at the water's edge or cutting a rail through a building.
      const count = lots.length
      for (let n = 0; n < (remote || sparse ? 1 : 3); n++) {
        const w = Math.max(7, width - 3 * n)
        const d = Math.round(w * 0.49)
        const h = Math.floor(height * (n === 0 ? 1 : n === 1 ? 0.58 : 0.28))
        const lot = { x, y, w, d, h, row, seed }
        const box = lotBox(lot)
        if (intersects(box, plaza) || blocked(box) || wet({ ...box, top: y - d })) continue
        lots.push(lot)
        break
      }
      if (count === lots.length && infill && !remote) {
        // Lower, narrower buildings in the small triangular spaces between
        // converging lines sit in the ground layer, beneath the overhead rail.
        for (const dx of [-9, 9]) {
          const w = 4 + Math.floor(rand() * 3),
            d = Math.round(w / 2)
          const micro = {
            x: x + dx,
            y: y + Math.floor(rand() * 6 - 3),
            w,
            d,
            h: 5 + Math.floor(rand() * 8),
            row,
            seed: seed + dx,
          }
          const box = lotBox(micro)
          if (!intersects(box, plaza) && !infill(box) && !wet(box)) lanes.push(micro)
        }
      }
    }
  }
  return { landmark, lots, lanes }
}
