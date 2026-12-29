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
    beacons = '',
    avenue = '',
    ramps = ''
  if (!sparse) {
    // Reserve every seventh block and thirteenth row for wide roads.
    // Curved slips follow the open corners instead of crossing rooftops.
    for (let i = 0; i <= 28; i += 7) {
      const x = 38 * i + 12.5
      avenue += `M${x} -50V840`
      for (let j = 0; j < 44; j += 13) {
        const y = n(j * 18.6 + 6)
        if (i === 0) avenue += `M-50 ${y}H1100`
        ramps += `M${x - 20} ${y}q20 0 20 14M${x} ${n(y - 14)}q0 14 20 14`
      }
    }
  }
  for (let j = -2; j < 44; j++) {
    const y = j * 18.6
    const face = ['', '', '', '', '', '', '', '']
    let bright = '',
      dim = '',
      edge = '',
      rim = '',
      cornice = '',
      accents = '',
      canopies = ''
    for (let i = -1; i <= 28; i++) {
      const x = 38 * i + (j % 2 ? 19 : 0) + 3
      if (i % 7 === 0 || j % 13 === 0) continue
      if (rand() < (sparse ? 0.76 : 0.13)) continue
      const w = n(9 + rand() * 7.6),
        d = n(w * 0.49)
      if (rand() < 0.08) {
        parks += `M${x} ${n(y - d)}l${w} ${d}-${w} ${d}-${w}-${d}Z`
        if (!sparse) canopies += `M${x - 5} ${n(y + 1)}l4 -7 4 7ZM${x + 2} ${n(y - 1)}l3 -9 4 9Z`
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
        if (!sparse && glass && h > 15) {
          // A few floors of glass catch the skyline, including an illuminated
          // cornice and the reflected edge of the taller tower behind.
          cornice += `M${n(x - w + 1)} ${n(top + 1)}l${n(w - 1)} ${n(d - 0.5)} ${n(w - 1)}-${n(d - 0.5)}`
          if (h > 23) {
            edge += `M${n(x + w - 1)} ${top}v${h}`
            accents += `M${n(x + w * 0.74)} ${n(top + d * 0.26 + 2)}v${n(h - 4)}m-2 ${n(5 - h)}v${n(h - 5)}`
          }
        }
        if (glass) edge += `M${x} ${base}v${h}M${n(x - w)} ${top}l${w} ${d} ${w}-${d}`
        if (h > 14) {
          face[6] += `M${x - 5} ${top}l4 -2 7 2 -4 3Z`
          face[7] += `M${x - 4} ${n(top - 2)}l4 -2 5 2 -4 2Z`
          if (!sparse && !glass && i % 3 === 0) {
            // Terraced roof gardens and smaller air handling units.
            face[6] += `M${x + 1} ${top}l4 -2 4 2 -4 2Z`
            face[7] += `M${x + 1} ${n(top - 1)}l4 -2 4 2 -4 2Z`
          }
          if (h > 24) {
            rim += `M${x} ${top}v-9`
            beacons += `M${x} ${n(top - 9)}h.3`
          }
        }
      }
    }
    const fills = ['#102841', '#071225', '#203953', '#182e4d', '#0c1a32', '#294a6b', '#0a1427', '#416484']
    rows.push(
      <g key={j}>
        {face.map((d, i) => d && <path key={i} fill={fills[i]} d={d} />)}
        {edge && <path d={edge} fill="none" stroke={district.light} strokeWidth=".44" opacity=".6" />}
        {dim && <path d={dim} stroke="#609ebd" strokeWidth=".77" strokeDasharray="1.15 1.4" opacity=".49" />}
        {bright && (
          <path d={bright} stroke="#ffcb82" strokeWidth=".83" strokeDasharray="1.8 1.4" opacity=".82" />
        )}
        {cornice && <path d={cornice} fill="none" stroke="#70ccf4" strokeWidth=".7" opacity=".6" />}
        {accents && <path d={accents} fill="none" stroke={district.light} strokeWidth="1" opacity=".4" />}
        {canopies && <path d={canopies} fill="#145353" stroke="#2c7876" strokeWidth=".55" opacity=".72" />}
        {rim && <path d={rim} stroke="#516783" strokeWidth=".77" />}
      </g>,
    )
  }
  return (
    <g>
      {!sparse && (
        <g fill="none">
          <path d={avenue} stroke="#010925" strokeWidth="6.4" opacity=".55" />
          <path d={avenue} stroke="#376487" strokeWidth="3.6" opacity=".42" />
          <path d={ramps} stroke="#386389" strokeWidth="2.3" opacity=".45" />
          <path
            d={avenue}
            stroke="#fdc87d"
            strokeWidth=".85"
            strokeDasharray="1.2 4.6 1.8 3.4"
            strokeLinecap="round"
            opacity=".8"
          />
          <path
            d={ramps}
            stroke="#9ff5ff"
            strokeWidth=".6"
            strokeDasharray=".6 2.8"
            strokeLinecap="round"
            opacity=".7"
          />
        </g>
      )}
      <path d={parks} fill="#10383b" stroke="#2b6d76" strokeWidth=".6" />
      <path d={shadows} fill="#060c17" opacity=".75" />
      {rows}
      <path d={beacons} stroke="#ff6f73" strokeLinecap="round" strokeWidth="3.6" opacity=".22" />
      <path d={beacons} stroke="#ffd697" strokeLinecap="round" strokeWidth="1.35" opacity=".84" />
    </g>
  )
})
