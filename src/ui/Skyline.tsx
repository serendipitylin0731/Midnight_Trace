import { memo } from 'react'
import type { BoardMap } from '../game/types'

// Axonometric projection. Each block has a front and a shaded return facade.
export const Skyline = memo(function Skyline({ map }: { map: BoardMap }) {
  let seed = 432121
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const blocks = []
  const dense = map.id.endsWith('full')
  const step = dense ? 19 : 30
  const xy = Object.values(map.stations)
  for (let i = -50; i < 50; i++) {
    for (let j = -50; j < 50; j++) {
      const x = 500 + i * step - j * step,
        y = 370 + (i + j) * step * 0.51
      if (x < -40 || y < -30 || x > 1040 || y > 780) continue
      if (i % 5 === 0 || j % 4 === 0 || rand() < 0.24) continue
      const near = xy.some(([a, b]) => Math.abs(a - x) < step * 0.95 && Math.abs(b - y) < step * 1.3)
      const h = step * (near ? 0.1 + rand() * 0.26 : rand() ** 2 * 1.55 + 0.18)
      blocks.push({ x, y, h, w: step * (0.48 + rand() * 0.37), glow: rand() < 0.28 })
    }
  }
  return (
    <g>
      {blocks
        .sort((a, b) => a.y - b.y)
        .map(({ x, y, h, w, glow }, i) => {
          const d = w * 0.51
          return (
            <g key={i} transform={'translate(' + x + ' ' + (y - h) + ')'}>
              <path d={`M${-w} 0L0 ${d}V${d + h}L${-w} ${h}Z`} fill="#152639" />
              <path d={`M0 ${d}L${w} 0V${h}L0 ${d + h}Z`} fill="#0a1320" />
              <path d={`M${-w} 0L0 ${-d}L${w} 0L0 ${d}Z`} fill="#21354a" stroke="#2b4258" strokeWidth=".38" />
              {h > 10 && (
                <path
                  d={`M2 ${d + 3}l${w - 4} ${2 - d}M2 ${d + 6}l${w - 4} ${2 - d}M2 ${d + 9}l${w - 4} ${2 - d}`}
                  fill="none"
                  strokeWidth=".72"
                  strokeDasharray="1.8 1.2"
                  stroke={glow ? '#547888' : '#253951'}
                />
              )}
              {h > 18 && (
                <path
                  d={`M${-w + 2} 4L-2 ${d + 2}M${-w + 2} 7L-2 ${d + 5}M${-w + 2} 11L-2 ${d + 9}`}
                  stroke="#31465b"
                  fill="none"
                  strokeWidth="1"
                  strokeDasharray="2 1.8"
                />
              )}
            </g>
          )
        })}
    </g>
  )
})
