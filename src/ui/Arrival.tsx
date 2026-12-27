import { useMemo, type CSSProperties } from 'react'
import { ArrowLeftRight, Crosshair, Gift, LogOut, TicketCheck } from 'lucide-react'
import type { Point } from './layout'
import { fractions, timeAt, type Clip } from './motion'
import './arrival.css'

const symbols = {
  capture: Crosshair,
  escape: LogOut,
  chance: Gift,
  ticket: TicketCheck,
  change: ArrowLeftRight,
}
type Signal = keyof typeof symbols
function Pulse({ point, kind, delay, scale }: { point: Point; kind: Signal; delay: number; scale: number }) {
  const Icon = symbols[kind]
  const big = kind === 'capture' || kind === 'escape'
  return (
    <div
      aria-hidden="true"
      className={'pulse-anchor ' + kind}
      style={
        {
          left: point.x,
          top: point.y,
          transform: 'scale(' + scale + ')',
          '--wait': delay + 'ms',
        } as CSSProperties
      }
    >
      <div className="pulse-floor">
        <i />
        <i />
      </div>
      {big && <div className="pulse-beam" />}
      {big &&
        Array.from({ length: 10 }, (_, i) => (
          <i
            key={i}
            className="pulse-fragment"
            style={
              {
                '--dx': Math.cos(i * 0.628) * 53 + 'px',
                '--dy': Math.sin(i * 0.628) * 28 - 21 + 'px',
                '--turn': i * 73 + 'deg',
                '--jitter': (i % 3) * 31 + 'ms',
              } as CSSProperties
            }
          />
        ))}
      <div className="pulse-symbol">
        <Icon size={16} strokeWidth={2.7} />
      </div>
    </div>
  )
}

export function Arrival({
  clip,
  screen,
  scale,
}: {
  clip: Clip
  screen: Record<string, Point>
  scale: number
}) {
  const schedule = useMemo(() => fractions(clip.stops, screen), [clip, screen])
  return (
    <>
      {clip.via.map((name, i) => (
        <Pulse
          key={i}
          point={screen[name]}
          kind="change"
          delay={timeAt(schedule[clip.stops.indexOf(name)]) * clip.duration}
          scale={scale * 0.85}
        />
      ))}
      {clip.signal && (
        <Pulse
          kind={clip.signal}
          point={screen[clip.stops.at(-1)!]}
          scale={scale}
          delay={clip.duration * 0.87}
        />
      )}
    </>
  )
}
