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
            {!l.loop && (
              <animate
                attributeName="opacity"
                values="0;1;1;0"
                keyTimes="0;0.025;0.975;1"
                dur={seconds + 's'}
                begin={-(i * 0.173 + 0.2) * seconds + 's'}
                repeatCount="indefinite"
              />
            )}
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
              <rect x="-12" y="-2.65" width="23" height="5.3" rx="2.4" fill="#dde9ff" />
              <path d="M-11 1.4H10Q9.7 2.7 8 2.8H-10Z" fill={l.color} />
              <path
                d="M-9 -1.8V.9M-6 -1.8V.9M-1.9 -1.8V.9M1.3 -1.8V.9M4.4 -1.8V.9"
                stroke="#25405f"
                strokeWidth="2.2"
              />
              <path d="M-4 -2.8v5.6M7 -1.8v2.8" stroke="#050c1d" strokeWidth="1.25" />
              <path d="M10 0L28 -5V5Z" fill="#ffebae" opacity=".24" />
              <circle cx="11" r="4.5" fill="#fff2c9" opacity=".22" />
              <circle cx="11" r="1.8" fill="#fff9d9" />
              <circle cx="-12" r="1.2" fill="#ff5a5e" />
            </g>
          </g>
        )
      })}
    </g>
  )
})
