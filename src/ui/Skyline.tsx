import { memo } from 'react'
import type { Lot } from './cityPlan'
import type { District } from './districts'
import type { BoardMap } from '../game/types'

const n = (v: number) => Math.round(v * 10) / 10

// Avenues and long shadows live on the ground, below canals and elevated lines.
export const Avenues = memo(function Avenues({ margin, lots }: { margin: number; lots: Lot[] }) {
  let avenue = '',
    ramps = '',
    shadows = ''
  const extent = 1000 + margin
  for (let row = -1; row <= 4; row++) {
    const y = row * 247
    avenue += 'M' + -margin + ' ' + y + 'H' + extent
    for (let i = -Math.ceil(margin / 266); i < extent / 266; i++) {
      const x = 38 * i * 7 + 12
      if (row === 0) avenue += 'M' + x + ' -240V1020'
      ramps += 'M' + (x - 20) + ' ' + y + 'q20 0 20 14M' + x + ' ' + (y - 14) + 'q0 14 20 14'
    }
  }
  for (const { x, y, w, d, h } of lots)
    if (h)
      shadows += `M${x - w - 2} ${y + 1}l${w + 2}-${d} ${n(w + h * 0.54)} ${n(d + h * 0.2)}-${w + 3} ${d + 1}Z`
  return (
    <>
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

      <path d={shadows} fill="#020719" opacity=".73" />
    </>
  )
})

// The smaller buildings under viaducts use only a few batched paths. This
// keeps the densely connected downtown readable at overview scale.
export const LowRise = memo(function LowRise({ lots }: { lots: Lot[] }) {
  let side = '',
    glint = '',
    roof = '',
    windows = ''
  for (const { x, y, w, d, h } of lots) {
    side += `M${x - w} ${y - h}l${w} ${d}v${h}l-${w}-${d}Z`
    glint += `M${x} ${y - h + d}l${w}-${d}v${h}l-${w} ${d}Z`
    roof += `M${x - w} ${y - h}l${w}-${d} ${w} ${d}-${w} ${d}Z`
    if (h > 6) windows += `M${x + 1} ${y - h + d + 3}l${w - 2}-${d - 1}`
  }
  return (
    <g data-city-layer="low-rise">
      <path d={side} fill="#101c32" />
      <path d={glint} fill="#26445e" />
      <path d={roof} fill="#31506b" stroke="#416687" strokeWidth=".34" />
      <path d={windows} stroke="#f6cc8e" strokeWidth=".85" strokeDasharray=".88 .55" />
    </g>
  )
})

// The deck height is fixed in the city plane. Project concrete piers down
// from the longer spans and deduplicate the shared sections on branch lines.
export const Viaducts = memo(function Viaducts({ map }: { map: BoardMap }) {
  const built = new Set<string>()
  let footing = '',
    crown = '',
    pillar = '',
    edge = '',
    warning = ''
  for (const { stops, loop, service } of map.lines) {
    if (service === 'walk' || service === 'shuttle') continue
    for (let j = 1; j < stops.length + Number(!!loop); j++) {
      const a = stops[j - 1],
        b = stops[j % stops.length]
      const key = a < b ? a + '→' + b : b + '→' + a
      if (built.has(key)) continue
      built.add(key)
      const [x, y] = map.stations[a],
        [u, v] = map.stations[b]
      const count = Math.floor(Math.abs(u - x) / 35)
      for (let i = 1; i <= count; i++) {
        const cx = n(x + ((u - x) * i) / (count + 1))
        const cy = n(y + ((v - y) * i) / (count + 1))
        footing += `M${cx - 4} ${n(cy + 9)}l4 -1.4 10 2 -6 2.7 -8 -1.5Z`
        pillar += `M${n(cx - 1.6)} ${cy}h3.2v9.4l-1.6 .7 -1.6-.7Z`
        edge += `M${n(cx - 1.1)} ${n(cy + 3)}v6.4`
        crown += `M${n(cx - 4)} ${n(cy + 1.5)}h8v1l-2 2h-4l-2-2Z`
        warning += `M${n(cx - 0.9)} ${n(cy + 8.4)}h.48`
      }
    }
  }
  return (
    <g data-city-layer="piers">
      <path d={footing} fill="#050d1e" opacity=".85" />
      <path d={pillar} fill="#162c4a" stroke="#081526" strokeWidth=".55" />
      <path d={edge} stroke="#558097" strokeWidth="1.1" />
      <path d={crown} fill="#5a7890" stroke="#0c1b32" strokeWidth=".5" />
      <path d={warning} stroke="#f6d59a" strokeLinecap="round" strokeWidth="1" />
    </g>
  )
})

// The skyline is painted from distant roofs to near ones. Each strip uses
// shared SVG paths instead of creating an element per face, floor or window.
export const Skyline = memo(function Skyline({
  lots,
  district,
  sparse = false,
}: {
  lots: Lot[]
  district: District
  sparse?: boolean
}) {
  const rows = []
  let parks = '',
    beacons = ''
  let start = 0
  while (start < lots.length) {
    const j = lots[start].row
    const face = ['', '', '', '', '', '', '', '']
    let bright = '',
      dim = '',
      edge = '',
      rim = '',
      cornice = '',
      accents = '',
      canopies = '',
      parapet = '',
      glassCap = '',
      mechanical = '',
      light = ''
    while (start < lots.length && lots[start].row === j) {
      const { x, y, w, d, h, seed } = lots[start++]
      // Keep facade choices independent of the lot density random stream.
      let state = seed ^ 0x76d31001
      const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
      if (!h) {
        parks += `M${x} ${n(y - d)}l${w} ${d}-${w} ${d}-${w}-${d}Z`
        if (!sparse)
          canopies +=
            seed % 3
              ? `M${x - 5} ${n(y + 1)}l4 -7 4 7ZM${x + 2} ${n(y - 1)}l3 -9 2 9Z`
              : `M${x - 6} ${y}a4 4 0 1 1 8 0ZM${x - 1} ${y - 3}a4 6 0 1 1 8 0Z`
        continue
      }
      const top = y - h,
        base = top + d
      const glass = rand() > 0.53
      const offset = glass ? 3 : 0
      // Rounded apartment towers share the same floor and material batches
      // as offices. Their footprint and full height fit the reserved block.
      if (!sparse && h >= 12 && w >= 10 && seed % 5 === 0) {
        const band = `a${w} ${d} 0 0 0 ${2 * w} 0`
        face[offset] += `M${x - w} ${top}v${h}${band}v-${h}Z`
        face[offset + 1] += `M${x} ${base}v${h}a${w} ${d} 0 0 0 ${w} -${d}v-${h}Z`
        const roof = `M${x - w} ${top}${band}a${w} ${d} 0 0 0 -${w * 2} 0Z`
        face[offset + 2] += roof
        if (glass) glassCap += roof
        face[6] += `M${x - 4} ${top}a4 2 0 1 0 8 0a4 2 0 1 0 -8 0Z`
        cornice += `M${x - w} ${top + 1}${band}`
        for (let i = 4; i < h - 2; i += 4) {
          const floor = `M${x - w} ${top + i}${band}`
          if (rand() > 0.81) bright += floor
          else dim += floor
        }
        continue
      }
      const left = `M${n(x - w)} ${top}l${w} ${d}v${h}l-${w}-${d}Z`
      const right = `M${x} ${base}l${w}-${d}v${h}l-${w} ${d}Z`
      const roof = `M${n(x - w)} ${top}l${w}-${d} ${w} ${d}-${w} ${d}Z`
      face[offset] += left
      face[offset + 1] += right
      face[offset + 2] += roof
      if (!sparse && h <= 12 && w > 8) {
        // Rows of skylights break up the broad roofs of lower buildings.
        parapet += `M${x - 5} ${top - 1}l6 3m-4 -4l6 3m-4 -4l6 3`
        if (h > 4) light += `M${x + 2} ${base + h - 2}l4 -2`
      }
      if (!sparse && h > 12) {
        parapet += `M${x - w + 2} ${top}l${w - 2}-${d - 1} ${w - 2} ${d - 1}-${w - 2} ${d - 1}Z`
        if (glass) glassCap += `M${x - w} ${top}l${w}-${d} ${w} ${d} -${w} ${d}Z`
        if (h > 23 && rand() > 0.34) mechanical += `M${x - 3} ${top - 1}h5m-4 1h5m-3 1h5`
        if (h > 18 && rand() > 0.66) light += `M${x + 1} ${base + h - 2}l${w - 2}-${d - 1}`
      }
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
          if (!sparse && !glass && w >= 10 && seed % 3 === 0) {
            // Terraced roof gardens and smaller air handling units.
            face[6] += `M${x + 1} ${top}l4 -2 4 2 -4 2Z`
            face[7] += `M${x + 1} ${n(top - 1)}l4 -2 4 2 -4 2Z`
          }
          if (h > 24 && seed % 3 !== 0) {
            rim += `M${x} ${top}v-9`
            beacons += `M${x} ${n(top - 9)}h.3`
          }
        }
      }
    }
    const fills = ['#152c45', '#0b1a30', '#294359', '#1f3956', '#102340', '#345472', '#111e30', '#6083a0']
    rows.push(
      <g key={j} fill="none">
        {face.map((d, i) => d && <path key={i} fill={fills[i]} d={d} />)}
        {glassCap && (
          <path d={glassCap} fill="none" stroke={district.light} strokeWidth=".75" opacity=".78" />
        )}
        {parapet && <path d={parapet} stroke="#142435" strokeWidth=".62" fill="none" opacity=".76" />}
        {light && <path d={light} stroke="#fcd490" strokeWidth="1.2" opacity=".77" />}
        {mechanical && <path d={mechanical} stroke="#0a1829" strokeWidth=".44" />}
        {edge && <path d={edge} fill="none" stroke={district.light} strokeWidth=".44" opacity=".6" />}
        {dim && <path d={dim} stroke="#71b7db" strokeWidth=".93" strokeDasharray="1.15 1.4" opacity=".58" />}
        {bright && (
          <path d={bright} stroke="#ffcb82" strokeWidth="1" strokeDasharray="1.8 1.4" opacity=".82" />
        )}
        {cornice && <path d={cornice} fill="none" stroke="#70ccf4" strokeWidth=".7" opacity=".6" />}
        {accents && <path d={accents} fill="none" stroke={district.light} strokeWidth="1" opacity=".4" />}
        {canopies && <path d={canopies} fill="#145353" stroke="#2c7876" strokeWidth=".55" opacity=".72" />}
        {rim && <path d={rim} stroke="#516783" strokeWidth=".77" />}
      </g>,
    )
  }

  return (
    <g data-city-layer="towers" data-towers={lots.length}>
      <path d={parks} fill="#10383b" stroke="#2b6d76" strokeWidth=".6" />
      {rows}
      <path d={beacons} stroke="#ff6f73" strokeLinecap="round" strokeWidth="3.6" opacity=".22" />
      <path d={beacons} stroke="#ffd697" strokeLinecap="round" strokeWidth="1.35" opacity=".84" />
    </g>
  )
})
