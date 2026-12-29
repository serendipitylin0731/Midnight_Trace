import { boardFrame } from './layout'
import { placeLandmark } from './miniature'
import { districts } from './districts'
import { Landmarks, CityBridges } from './Landmarks'
import { Avenues, LowRise, Skyline, Viaducts } from './Skyline'
import { Atmosphere } from './Atmosphere'
import type { IncidentId } from '../game/operations'
import { memo, useMemo } from 'react'
import type { BoardMap } from '../game/types'
import { planDistrict } from './cityPlan'

function scene(map: BoardMap, w: number, h: number, miniature = false) {
  const frame = miniature ? { x: 0, y: 0, w, h } : boardFrame(map, w, h)
  const spare = (Math.max(frame.x, w - frame.x - frame.w, 0) * 1000) / frame.w
  // Allocate another four city blocks at a time on ultra-wide displays.
  const margin = miniature ? 0 : Math.min(1520, Math.ceil((spare + 22) / 152) * 152)
  const transform =
    'translate(' + frame.x + ' ' + frame.y + ') scale(' + frame.w / 1000 + ' ' + frame.h / 740 + ')'
  return { margin, transform, inset: frame.y > 0 }
}

function districtPlan(map: BoardMap, margin: number, miniature: boolean, inset: boolean) {
  const base = districts[map.name] ?? districts.上海
  const district = miniature ? placeLandmark(map, base) : base
  const { lots, landmark, lanes } = planDistrict(map, district, margin, miniature, inset)
  // The shoreline continues past the board. Keep boat speed and spacing
  // consistent on short inland rivers and long coastlines alike.
  let ferries = 3
  if (!miniature && typeof document !== 'undefined') {
    const curve = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    curve.setAttribute('d', base.water)
    if (curve.getTotalLength) ferries = Math.max(1, Math.round(curve.getTotalLength() / 475))
  }
  return { margin, lots, lanes, ferries, district: { ...district, landmark } }
}
export function useDistrict(map: BoardMap, w: number, h: number, miniature = false, enabled = true) {
  const { margin, transform, inset } = scene(map, w, h, miniature)
  const plan = useMemo(
    () => (enabled ? districtPlan(map, margin, miniature, inset) : undefined),
    [map, margin, miniature, inset, enabled],
  )
  return useMemo(() => plan && { ...plan, transform }, [plan, transform])
}
type Plan = NonNullable<ReturnType<typeof useDistrict>>

// Ground and skyline share a single reservation map with the rail deck.
// Every layer is decorative — the interactive stations always render last.
export const CityFront = memo(function CityFront({ plan }: { plan: Plan }) {
  const { district, lots, transform } = plan
  const [, x, y] = district.landmark
  return (
    <g pointerEvents="none" aria-hidden="true" transform={transform} data-city-layer="foreground">
      <Skyline lots={lots} district={district} />
      <ellipse cx={x} cy={y} rx="114" ry="66" fill="url(#city-halo)" opacity=".35" />
      <Landmarks district={district} />
    </g>
  )
})

export const City = memo(function City({
  map,
  w,
  h,
  traffic,
  weather,
  event,
  frozen,
  miniature = false,
  plan,
}: {
  map: BoardMap
  w: number
  h: number
  traffic: boolean
  weather: boolean
  event?: IncidentId
  frozen: boolean
  miniature?: boolean
  plan?: Plan
}) {
  const preview = useDistrict(map, w, h, miniature, !plan)
  const { district, lots, lanes, transform, margin, ferries } = plan ?? preview!
  const { water, branch, inlet, span, light } = district
  return (
    <g transform={transform} pointerEvents="none" aria-hidden="true" data-city-layer="ground">
      <defs>
        <pattern
          id="streets"
          width="220"
          height="185"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-19)"
        >
          <g fill="none" stroke="#304156" opacity=".42">
            <path d="M0 1H220M1 0V185M126 0V185M0 103H220" strokeWidth="1.7" />
            <path
              d="M0 24H77V103M45 24V0M77 50H126M103 50V0M55 24V70H0M20 24V103M80 79H220M146 79V0M126 38H220M164 38V79M196 38V0M199 79V130H220M0 123H125M80 103V185M0 158H52V123M23 158V185M126 156H220M158 103V156M126 126H158M180 156V185M95 123V185"
              strokeWidth=".8"
            />
          </g>
          <path
            fill="#1d2e40"
            opacity=".28"
            d="M4 74h12v25H4zm79-20h39v21H83zm-56 110h48v16H27zm138-54h26v38h-26zM151 4h39v28h-39z"
          />
        </pattern>
        <pattern id="squares" width="50" height="50" patternUnits="userSpaceOnUse">
          <path d="M50 0H0V50" stroke="#526884" opacity=".09" fill="none" />
          <path d="M0 4V0H4" stroke="#7c9fbd" opacity=".16" fill="none" />
        </pattern>
        <radialGradient id="depth" cx="500" cy="324" r="1250" gradientUnits="userSpaceOnUse">
          <stop stopColor="#19354e" />
          <stop offset=".58" stopColor="#10243f" />
          <stop offset="1" stopColor="#050d20" />
        </radialGradient>
        <linearGradient id="blue-ridge" x1=".03" y1=".6" x2=".93" y2=".22">
          <stop stopColor="#102840" />
          <stop offset=".34" stopColor="#589bba" />
          <stop offset=".38" stopColor="#85d3d9" />
          <stop offset=".62" stopColor="#174675" />
          <stop offset="1" stopColor="#337a9a" />
        </linearGradient>
        <linearGradient id="quay-glass" x2="1" y2="0">
          <stop stopColor="#0e2542" />
          <stop offset=".5" stopColor="#1a6986" />
          <stop offset="1" stopColor="#0c2644" />
        </linearGradient>
        <pattern
          id="ripples"
          width="41"
          height="29"
          patternUnits="userSpaceOnUse"
          patternTransform="skewX(-8)"
        >
          <path
            d="M2 1h7m-6 2h8m-11 2h9m-3 2h7m-9 2h5m2 2h4m4 6h5m-3 2h9m-6 2h10m-11 2h12m-15 2h9m-7 2h4"
            stroke="#86fdff"
            strokeWidth="1"
            strokeOpacity=".34"
          />
          <path
            d="M22 3h4m-6 2h7m-4 2h4M2 19h5m-4 2h6m-7 2h3"
            stroke="#ffdc96"
            strokeWidth="1"
            strokeOpacity=".46"
          />
        </pattern>
        <radialGradient id="city-halo">
          <stop stopColor={light} stopOpacity=".65" />
          <stop offset="1" stopColor={light} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="pearl" cx=".3" cy=".23">
          <stop stopColor="#fff0b9" />
          <stop offset=".52" stopColor="#da6c79" />
          <stop offset="1" stopColor="#76385e" />
        </radialGradient>
        <linearGradient id="bluewater" x2=".33" y2="1">
          <stop stopColor="#081731" />
          <stop offset=".31" stopColor="#104165" />
          <stop offset=".49" stopColor="#1a516e" />
          <stop offset=".64" stopColor="#142f56" />
          <stop offset="1" stopColor="#0b203c" />
        </linearGradient>
        <pattern
          id="waves-fill"
          patternUnits="userSpaceOnUse"
          width="23"
          height="9"
          patternTransform="rotate(-11)"
        >
          <path d="M0 2h3m5 3h6m4 -3h2" stroke="#6fadd6" strokeOpacity=".18" strokeWidth=".5" />
        </pattern>
        <linearGradient id="rail-afterglow">
          <stop stopColor="white" stopOpacity="0" />
          <stop offset="1" stopColor="white" stopOpacity=".65" />
        </linearGradient>
      </defs>
      <rect x="-1650" y="-800" width="4300" height="2340" fill="#09121c" />
      <rect x="-1650" y="-800" width="4300" height="2340" fill="url(#depth)" />
      <rect x="-1650" y="-800" width="4300" height="2340" fill="url(#streets)" />
      <path
        stroke="#34455a"
        strokeWidth="3"
        fill="none"
        opacity=".28"
        d="M-30 426L251 381Q273 376 292 350L460 83L537 -40M-10 710L247 593Q314 566 361 562L646 542Q736 541 803 505L1030 384M121 791L191 502L195 182Q192 135 247 120L591 92Q682 84 773 141L995 297M619 -30L565 129L534 393L723 755M-10 132L330 269Q381 288 431 268L1000 67"
      />
      {!miniature && <Avenues margin={margin} lots={lots} />}
      {district.highlights.map(([x, y], i) => (
        <ellipse key={i} cx={x} cy={y} rx={112} ry={72} fill="url(#city-halo)" opacity=".21" />
      ))}
      {inlet && (
        <>
          <path d={inlet} fill="url(#bluewater)" stroke="#3b627c" strokeWidth="3" />
          <path d={inlet} fill="url(#waves-fill)" />
        </>
      )}
      {branch && (
        <>
          <path d={branch} fill="none" stroke="#32516b" strokeWidth={span * 0.58 + 2} />
          <path d={branch} fill="none" stroke="#0b233a" strokeWidth={span * 0.58} />
        </>
      )}
      <g fill="none" strokeLinejoin="round" strokeLinecap="round">
        <path d={water} stroke="#070f1b" strokeWidth={span + 6} />
        <path d={water} stroke="url(#blue-ridge)" strokeWidth={span + 4} />
        <path d={water} stroke="#182b41" strokeWidth={span + 2.8} />
        <path
          d={water}
          stroke="#ffcd80"
          strokeWidth={span + 1.25}
          strokeDasharray="1 4 3 7"
          opacity=".67"
          strokeLinecap="butt"
        />
        <path d={water} stroke="url(#bluewater)" strokeWidth={span} />
        <path d={water} stroke="url(#waves-fill)" strokeWidth={span} />
        {!miniature && <path d={water} stroke="url(#ripples)" strokeWidth={span * 0.84} opacity=".64" />}
        <path d={water} stroke="url(#quay-glass)" strokeWidth={span * 0.31} opacity=".28" />
        <path d={water} stroke="#7fb2c6" strokeWidth="1.1" opacity=".32" strokeDasharray=".8 1 3 215" />
      </g>
      {traffic && (
        <g className="ferries" aria-hidden="true">
          {Array.from({ length: ferries }, (_, i) => (
            <g key={i}>
              <animateMotion
                path={water}
                rotate="auto"
                dur={ferries * 32 + 's'}
                begin={-(i * 32 + 12) + 's'}
                repeatCount="indefinite"
              />
              <g transform={'scale(' + Math.min(1, span / 12) + ')'}>
                <path
                  d="M-4 -1 L-14 -2.6 M-3 .9 L-10 2 M-5 0 H-17"
                  stroke="#9ddcfa"
                  opacity=".6"
                  fill="none"
                  strokeWidth=".55"
                  strokeLinecap="round"
                />
                <path fill="#f0d8a0" d="M-5 -1.6 H2 L5 0 L2 1.6 H-5Z" />
                <rect fill="#486480" x="-3" y="-1.25" width="5" height="2.5" rx=".5" />
                <circle fill="#ffc55c" cx="3" cy="0" r=".65" />
              </g>
            </g>
          ))}
        </g>
      )}
      <CityBridges district={district} />
      <rect x="-1650" y="-800" width="4300" height="2340" fill="url(#squares)" opacity=".75" />
      {miniature ? (
        <>
          <g opacity=".68">
            <Skyline lots={lots} district={district} sparse />
          </g>
          <Landmarks district={district} miniature />
        </>
      ) : (
        <>
          <LowRise lots={lanes} />
          <Viaducts map={map} />
        </>
      )}
      {weather && <Atmosphere district={district} mode={map.mode} event={event} frozen={frozen} />}
    </g>
  )
})
