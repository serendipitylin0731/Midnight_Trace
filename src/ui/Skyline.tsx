import { memo } from 'react'
import type { BoardMap } from '../game/types'
import type { District } from './districts'

// Draw blocks in back-to-front strips, batching all faces of the same
// material. The number of SVG elements stays small even on large networks.
export const Skyline = memo(function Skyline({
  map,
  district,
  sparse = false,
}: {
  map: BoardMap
  district: District
  sparse?: boolean
}) {
  let seed = map.name.charCodeAt(0) * 271 + map.name.charCodeAt(1)
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  // Index stations by the few building rows they can overlap. Scanning an
  // entire metropolitan network per building delayed the first map frame.
  const stations = new Map<number, number[]>()
  for (const [x, y] of Object.values(map.stations)) {
    const row = Math.round((y + 5) / 18.6)
    for (let j = row - 1; j <= row + 1; j++) {
      if (Math.abs(y - j * 18.6 + 5) >= 19) continue
      if (!stations.has(j)) stations.set(j, [])
      stations.get(j)!.push(x)
    }
  }
  const n = (v: number) => Math.round(v * 10) / 10
  const rows = []
  let shadows = '',
    parks = '',
    beacons = ''
  for (let j = -2; j < 44; j++) {
    const y = j * 18.6
    const face = ['', '', '', '', '', '', '', '']
    let bright = '',
      dim = '',
      edge = '',
      rim = ''
    for (let i = -1; i <= 28; i++) {
      const x = 38 * i + (j % 2 ? 19 : 0) + 3
      if (i % 7 === 0 || j % 13 === 0 || rand() < (sparse ? 0.76 : 0.13)) continue
      const w = n(9 + rand() * 7.6),
        d = n(w * 0.49)
      if (rand() < 0.08) {
        parks += `M${x} ${n(y - d)}l${w} ${d}-${w} ${d}-${w}-${d}Z`
        continue
      }
      const urban = district.highlights.some(([a, b]) => (a - x) ** 2 + (b - y) ** 2 < 82 ** 2)
      const near = stations.get(j)?.some((a) => Math.abs(a - x) < 16)
      const h = n(2 + rand() ** 1.75 * (near ? 9 : urban ? 47 : 25))
      const top = n(y - h),
        base = n(top + d)
      const glass = rand() > 0.6
      const offset = glass ? 3 : 0
      const left = `M${n(x - w)} ${top}l${w} ${d}v${h}l-${w}-${d}Z`
      const right = `M${x} ${base}l${w}-${d}v${h}l-${w} ${d}Z`
      const roof = `M${n(x - w)} ${top}l${w}-${d} ${w} ${d}-${w} ${d}Z`
      shadows += `M${n(x - w - 2)} ${n(y + 1)}l${w + 2}-${d} ${n(w + h * 0.54)} ${n(d + h * 0.2)}-${n(w + 3)} ${d + 1}Z`
      face[offset] += left
      face[offset + 1] += right
      face[offset + 2] += roof
      if (h > 8) {
        const warm = rand() < 0.42
        for (let floor = 4; floor < h - 1; floor += 3.72) {
          const row = `M${x + 1.6} ${n(base + floor)}l${n(w - 3)}-${n(d - 1.5)}`
          if (warm && rand() < 0.42) bright += row
          else dim += row
          if (rand() < 0.64) dim += `M${n(x - w + 1.8)} ${n(top + floor)}l${n(w - 4)} ${n(d - 2)}`
        }
        if (glass) edge += `M${x} ${base}v${h}M${n(x - w)} ${top}l${w} ${d} ${w}-${d}`
        if (h > 14) {
          face[6] += `M${x - 5} ${top}l4 -2 7 2 -4 3Z`
          face[7] += `M${x - 4} ${n(top - 2)}l4 -2 5 2 -4 2Z`
          if (h > 24) {
            rim += `M${x} ${top}v-9`
            beacons += `M${x} ${n(top - 9)}h.3`
          }
        }
      }
    }
    const fills = ['#14283e', '#0b1728', '#22384e', '#1b3149', '#0e1c2e', '#29425a', '#0d1a2b', '#34516b']
    rows.push(
      <g key={j}>
        {face.map((d, i) => d && <path key={i} fill={fills[i]} d={d} />)}
        {edge && <path d={edge} fill="none" stroke={district.light} strokeWidth=".44" opacity=".6" />}
        {dim && <path d={dim} stroke="#425e75" strokeWidth=".84" strokeDasharray="1.1 1.3" opacity=".76" />}
        {bright && (
          <path d={bright} stroke="#efb875" strokeWidth=".82" strokeDasharray="1.8 1.4" opacity=".66" />
        )}
        {rim && <path d={rim} stroke="#516783" strokeWidth=".77" />}
      </g>,
    )
  }
  return (
    <g>
      <path d={parks} fill="#123637" stroke="#235451" strokeWidth=".6" />
      <path d={shadows} fill="#060c17" opacity=".75" />
      {rows}
      <path d={beacons} stroke="#ff9489" strokeLinecap="round" strokeWidth="1.3" opacity=".68" />
    </g>
  )
})
