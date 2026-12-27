import { memo, useEffect, useState } from 'react'
import type { Line } from '../game/types'

type Path = Line & { d: string }
export const Traffic = memo(function Traffic({
  paths,
  selected,
  k,
}: {
  paths: Path[]
  selected: string
  k: number
}) {
  const [quiet, setQuiet] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setQuiet(mq.matches)
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  if (quiet) return null
  const locals = paths.filter((l) => l.service !== 'walk' && l.service !== 'shuttle')
  const lines = selected
    ? locals.filter((l) => l.id === selected)
    : locals
        .filter((l) => l.stops.length >= 12)
        .sort((a, b) => Number(!!b.loop) - Number(!!a.loop))
        .slice(0, 5)
  return (
    <g className="traffic" pointerEvents="none" aria-hidden="true">
      {lines.map((l, i) => {
        const seconds = Math.min(36, Math.max(14, l.stops.length * 0.92))
        return (
          <g key={l.id}>
            <animateMotion
              path={l.d}
              rotate="auto"
              dur={seconds + 's'}
              begin={-(i * 0.173 + 0.2) * seconds + 's'}
              repeatCount="indefinite"
            />
            <g transform={'scale(' + k + ')'}>
              <path d="M-34 -1.4H-6V1.4H-34Z" fill={'url(#rail-afterglow)'} opacity=".8" />
              <rect
                x="-13"
                y="-3.1"
                width="25"
                height="6.2"
                rx="3"
                fill="#071525"
                stroke="#051124"
                strokeWidth="1"
              />
              <rect x="-12" y="-2.4" width="23" height="4.8" rx="2.4" fill="#e9f4ff" />
              <path d="M-9 -1V1M-4 -1V1M1 -1V1" stroke="#294a61" strokeWidth="3" />
              <rect x="4" y="-1.65" width="4" height="3.3" rx="1.4" fill={l.color} />
              <path d="M10 0L26 -5V5Z" fill="#FFF1BE" opacity=".18" />
              <circle cx="11" r="1.8" fill="#fff9d9" />
              <circle cx="-12" r="1.2" fill="#fe7863" />
            </g>
          </g>
        )
      })}
    </g>
  )
})
