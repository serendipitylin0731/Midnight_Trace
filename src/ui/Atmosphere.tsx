import { memo, useEffect, useRef } from 'react'
import type { IncidentId } from '../game/operations'
import type { District } from './districts'
import type { Mode } from '../game/types'

// Paint below the tracks. Atmosphere only reads the public timetable and
// decorative district coordinates, never the location or side of a player.
const palettes = {
  mist: ['#a2c8dc', '#55718b'],
  amber: ['#ffad58', '#be5a5b'],
  dawn: ['#ffc499', '#d2849a'],
  current: ['#53e8ba', '#2387af'],
  sweep: ['#5497ed', '#34e8ff'],
  clear: ['#7ecdfa', '#81e6e6'],
  night: ['#8755cb', '#155e96'],
  stars: ['#be78ff', '#7c41df'],
  fair: ['#ff6d68', '#ffc978'],
}
type Sky = keyof typeof palettes
export const incidentSky: Record<IncidentId, Sky> = {
  bypass: 'current',
  work: 'amber',
  moving: 'current',
  gates: 'amber',
  first: 'dawn',
  peak: 'amber',
  fog: 'mist',
  net: 'sweep',
  gift: 'fair',
  power: 'sweep',
  wash: 'clear',
  coin: 'fair',
  nonstop: 'current',
  snack: 'fair',
  tailwind: 'clear',
  tandem: 'current',
  festival: 'fair',
  shuttle: 'current',
  banner: 'sweep',
  rhythm: 'current',
}
const streets = [186, 288, 371, 473, 556, 658].flatMap((y) => [y, y + 3])
function lightAt(i: number, t: number) {
  const progress = (i * 0.347 + t / (44 + (i % 5) * 4)) % 1
  const x = -90 + 1180 * (i % 2 ? 1 - progress : progress)
  return 'translate(' + x + ' ' + streets[i] + ')'
}
const motes = Array.from({ length: 27 }, (_, i) => ({
  x: 118 + ((i * 129.713) % 775),
  y: 108 + ((i * i * 8.81 + i * 311) % 530),
  duration: 6 + (i % 7),
  delay: -((i * 2.06) % 9),
}))
export const Atmosphere = memo(function Atmosphere({
  district,
  mode,
  event,
  frozen,
}: {
  district: District
  mode?: Mode
  event?: IncidentId
  frozen: boolean
}) {
  const sky: Sky | null = event
    ? incidentSky[event]
    : mode === 'night'
      ? 'night'
      : mode === 'orbit'
        ? 'stars'
        : null
  const holder = useRef<SVGGElement>(null)
  const elapsed = useRef(0)
  useEffect(() => {
    const el = holder.current
    if (!el || !sky || frozen) return
    const light = el.querySelectorAll('.floating-light,.window-light')
    const haze = el.querySelectorAll('.city-breeze')
    const pulse = el.querySelectorAll('.city-ping')
    const lanes = el.querySelectorAll('.city-lane')
    const quiet = matchMedia('(prefers-reduced-motion: reduce)')
    // Animated transforms on very large SVG groups create oversized
    // compositing layers in some browsers. Only update the small set of
    // decorative marks, at low cadence, and freeze them during gestures.
    const cadence = lanes.length ? 61 : sky === 'fair' ? 78 : pulse.length ? 88 : 138
    let handle = 0,
      last = 0
    function frame(now: number) {
      handle = requestAnimationFrame(frame)
      if (document.hidden || quiet.matches || now - last < cadence || el!.closest('.moving')) return
      elapsed.current += Math.min(now - last, cadence + 26) / 1000
      last = now
      const time = elapsed.current
      light.forEach((item, i) => {
        const mote = motes[i],
          phase = ((time - mote.delay) / mote.duration) % 1
        if (sky !== 'fair' && i % 2 === 0) return
        item.setAttribute('opacity', String(0.08 + Math.sin(phase * Math.PI) * 0.81))
        if (sky === 'fair')
          item.setAttribute('transform', 'translate(' + phase * 17 + ' ' + (28 - phase * 75) + ')')
      })
      haze.forEach((item, i) => {
        if (i % 2 === 0) return
        const offset = Math.sin((time + i * 4.71) * 0.085)
        item.setAttribute('transform', 'translate(' + offset * 46 + ' ' + offset * 6 + ')')
      })
      pulse.forEach((item, i) => {
        const phase = (time * 0.2 + 0.17 * i) % 1
        item.setAttribute('r', String(25 + 80 * phase))
        item.setAttribute('opacity', String(0.52 * Math.sin(phase * Math.PI)))
      })
      lanes.forEach((item, i) => item.setAttribute('transform', lightAt(i, time)))
    }
    function sync() {
      cancelAnimationFrame(handle)
      if (!quiet.matches) handle = requestAnimationFrame(frame)
    }
    sync()
    quiet.addEventListener('change', sync)
    return () => {
      cancelAnimationFrame(handle)
      quiet.removeEventListener('change', sync)
    }
  }, [sky, frozen])
  if (!sky) return null
  const [primary, secondary] = palettes[sky]
  const [, x, y, height] = district.landmark
  const fair = sky === 'fair'
  const mist = sky === 'mist'
  const night = sky === 'night' || sky === 'stars'
  const dawn = sky === 'dawn'
  const line = sky === 'current' || sky === 'clear' || sky === 'amber'
  return (
    <g
      key={sky}
      ref={holder}
      className={'atmosphere sky-' + sky + (frozen ? ' still' : '')}
      aria-hidden="true"
      pointerEvents="none"
    >
      <defs>
        <linearGradient id="city-tint" x1=".1" y1=".08" x2=".59" y2="1">
          <stop stopColor={primary} stopOpacity={dawn ? 0.32 : mist ? 0.26 : 0.11} />
          <stop offset=".62" stopColor={secondary} stopOpacity={dawn ? 0.085 : mist ? 0.14 : 0.035} />
          <stop offset="1" stopColor="#0e182a" stopOpacity=".01" />
        </linearGradient>
        <radialGradient id="aurora">
          <stop stopColor={primary} stopOpacity=".8" />
          <stop offset=".38" stopColor={secondary} stopOpacity=".35" />
          <stop offset="1" stopColor={secondary} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="-1650" y="-800" width="4300" height="2340" fill="url(#city-tint)" />
      <ellipse
        cx={x}
        cy={y - height * 0.45}
        rx={dawn ? 350 : 195}
        ry={dawn ? 225 : 148}
        fill="url(#aurora)"
        opacity={dawn ? 0.46 : 0.21}
      />
      {district.highlights.map(([cx, cy], i) => (
        <g key={i} transform={'translate(' + cx + ' ' + cy + ')'}>
          <ellipse rx="69" ry="53" fill="url(#aurora)" opacity=".19" />
          {sky === 'sweep' && (
            <g transform="scale(1 .58)" fill="none" stroke={secondary}>
              <circle r="64" className="city-ping" strokeWidth=".8" />
              <ellipse rx="52" ry="52" strokeDasharray="1 5" opacity=".38" />
            </g>
          )}
        </g>
      ))}
      {mist && (
        <g fill="none" stroke="#d6f8ff" opacity=".045">
          <path strokeWidth={district.span * 2.1} d={district.water} />
          <path strokeWidth={district.span * 3.2} d={district.water} />
        </g>
      )}
      {mist &&
        Array.from({ length: 6 }, (_, i) => (
          <g key={i} className="city-breeze">
            <ellipse
              cx={205 + ((i * 183) % 610)}
              cy={152 + i * 73}
              rx={220 + i * 19}
              ry={31 + (i % 3) * 14}
              fill="url(#aurora)"
              opacity=".35"
            />
            <ellipse
              cx={322 + ((i * 183) % 510)}
              cy={168 + i * 73}
              rx="182"
              ry="11"
              fill="url(#aurora)"
              opacity=".16"
            />
          </g>
        ))}
      {line && (
        <g transform="rotate(-19 500 370)" strokeLinecap="round" fill="none" strokeWidth=".72">
          <path
            d="M-60 186H1120 M-51 288H1090 M-50 371H1080 M-13 473H1090 M-50 556H1120 M10 658H1060"
            stroke={primary}
            opacity=".23"
            strokeDasharray="2 5 5 86 12 154"
          />
          <path
            d="M1120 189H-60 M1090 291H-51 M1080 374H-50 M1090 476H-13 M1120 559H-50 M1060 661H10"
            stroke={secondary}
            opacity=".23"
            strokeDasharray="2 4 8 101 12 137"
          />
          {streets.map((y, i) => (
            <path
              key={y}
              transform={lightAt(i, 0)}
              className="city-lane"
              stroke={i % 2 ? secondary : primary}
              d={i % 2 ? 'M0 0h4m2 0h3' : 'M0 0h-4m-2 0h-3'}
              strokeWidth="1.1"
              opacity=".75"
            />
          ))}
        </g>
      )}
      {dawn && (
        <g fill="#fff0ce" opacity=".055">
          <path d="M30 0h125l590 615ZM185 0h40l420 415ZM352 0h19l108 201Z" />
          <path d="M135 0h24L580 476Z" />
        </g>
      )}
      {(fair || night || dawn) &&
        motes.map(({ x: cx, y: cy }, i) => (
          <g key={i} className={fair ? 'floating-light' : 'window-light'}>
            <ellipse
              cx={cx}
              cy={cy}
              rx={fair ? 11 : 5}
              ry={fair ? 14 : 5}
              fill="url(#aurora)"
              opacity=".65"
            />
            {fair ? (
              <g transform={'translate(' + cx + ' ' + cy + ')'}>
                <rect x="-2" y="-4" width="4" height="6" rx="1" fill="#ff8762" />
                <rect x="-1.3" y="-3.2" width="2.6" height="4.3" fill="#ffd17a" />
                <path d="M0 3v2" stroke="#ff7958" strokeWidth=".75" />
              </g>
            ) : sky === 'stars' && i % 3 === 0 ? (
              <path
                transform={'translate(' + cx + ' ' + cy + ')'}
                d="M-3.4 0l2.8-.6L0-4l.6 3.4L3.4 0 .6.6 0 4-.6.6Z"
                fill="#fbdeff"
              />
            ) : (
              <circle cx={cx} cy={cy} r=".75" fill="#ffecc9" />
            )}
          </g>
        ))}
    </g>
  )
})
