import { Fragment } from 'react'
import type { District, Silhouette } from './districts'

// Heights run up from street level. Each horizontal section is a polygon
// seen from above, and adjacent sections are joined by shaded panels.
type Section = [height: number, radius: number, twist?: number, offset?: number]
const color = ['#101d36', '#143354', '#205478', '#2c6084', '#44799a', '#72abb9']
const pt = (n: number) => Math.round(n * 100) / 100
function Tower({ rings, sides = 8, lights = true }: { rings: Section[]; sides?: number; lights?: boolean }) {
  const levels = rings.map(([y, r, twist = 0, offset = 0]) =>
    Array.from({ length: sides }, (_, i) => {
      const theta = (2 * Math.PI * i) / sides + Math.PI / 2 + twist
      return [pt(offset + r * Math.cos(theta)), pt(r * Math.sin(theta) * 0.42 - y)] as const
    }),
  )
  return (
    <>
      {levels.slice(0, -1).map((lower, j) => {
        const upper = levels[j + 1]
        const faces = lower.map((a, i) => {
          const k = (i + 1) % sides,
            b = lower[k],
            c = upper[k],
            d = upper[i]
          const dx = a[0] - b[0] + d[0] - c[0]
          const slope = (a[1] - b[1] + d[1] - c[1]) / (Math.abs(dx) + 0.02)
          if (dx < 0) return null
          return (
            <path
              key={i}
              d={'M' + a + 'L' + b + ' ' + c + ' ' + d + 'Z'}
              fill={color[Math.max(0, Math.min(5, Math.round(2.1 + slope * 3.3)))]}
              stroke={lights ? 'currentColor' : '#416283'}
              strokeOpacity={0.46}
              strokeWidth=".42"
            />
          )
        })
        return <g key={j}>{faces}</g>
      })}
      <polygon
        points={levels.at(-1)!.join(' ')}
        fill="#466983"
        stroke="currentColor"
        strokeOpacity=".55"
        strokeWidth=".55"
      />
    </>
  )
}
function Lamp({ x = 0, y = 0, r = 1 }: { x?: number; y?: number; r?: number }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ')'}>
      <circle r={r * 8} fill="url(#city-halo)" opacity=".76" />
      <circle r={r * 1.45} fill="currentColor" />
      <circle r={r * 0.73} fill="#f1fafc" />
    </g>
  )
}
function Pagoda({ kind }: { kind: Silhouette }) {
  const small = kind === 'gate' || kind === 'bell'
  const floors = small ? 2 : kind === 'stupa' ? 7 : kind === 'pagoda' ? 6 : 4
  const height = (small ? 66 : 75) / floors
  return (
    <>
      <Tower
        rings={[
          [0, small ? 59 : 39],
          [10, small ? 55 : 34],
          [15, small ? 54 : 36],
        ]}
        sides={4}
      />
      {Array.from({ length: floors }, (_, i) => {
        const w = (small ? 50 : 34) - i * (small ? 9 : 3),
          y = -15 - height * i
        return (
          <g key={i} transform={'translate(0 ' + y + ')'}>
            <Tower
              rings={[
                [0, w * 0.68],
                [height * 0.58, w * 0.68],
              ]}
              sides={4}
            />
            {[-1, 1].map((d) => (
              <g key={d} transform={'scale(' + d + ' 1)'}>
                <path
                  d={`M0 1L${w} ${-height * 0.66}Q${w * 0.5} ${-height * 0.61} ${w * 0.28} ${-height}L0 ${-height * 0.66}Z`}
                  fill={d === 1 ? '#18293d' : '#356079'}
                  stroke="currentColor"
                  strokeWidth=".8"
                />
                <path
                  d={`M0 0L${w} ${-height * 0.66} M0 ${height * 0.21}L${w * 0.68} ${-height * 0.22}`}
                  fill="none"
                  stroke="#ffc777"
                  strokeDasharray="2 2"
                  strokeWidth="1.8"
                  opacity=".9"
                />
              </g>
            ))}
          </g>
        )
      })}
      <path d="M0 -82V-100" stroke="currentColor" strokeWidth="2" />
      <Lamp y={-100} />
    </>
  )
}
function Shape({ kind }: { kind: Silhouette }) {
  switch (kind) {
    case 'pearl':
      return (
        <>
          <g fill="none">
            <path d="M-15 0L-3 -26V-65M15 0L3 -26V-65M0 0V-96" stroke="#172b45" strokeWidth="3.5" />
            <path d="M-15 0L-3 -26V-65M15 0L3 -26V-65M0 0V-96" stroke="#76a3be" strokeWidth="2" />
            <path d="M0 -68V-101" stroke="#f39897" strokeWidth="1.45" />
            <path
              d="M-3.5 -24V-62M3.5 -24V-62M0 -68V-100"
              stroke="#ffddbf"
              strokeWidth=".9"
              strokeDasharray=".9 1.1"
            />
            <path d="M-6 -41H6M-6 -38H6M-5 -51H5" stroke="#86cfdd" strokeWidth=".9" />
          </g>
          {[
            [24, 12],
            [66, 8],
            [82, 3.2],
          ].map(([y, r]) => (
            <g key={y} transform={'translate(0 ' + -y + ')'}>
              <circle r={r} fill="url(#pearl)" stroke="#905368" strokeWidth=".78" />
              <ellipse rx={r * 1.08} ry={r * 0.26} fill="none" stroke="#fdae9d" strokeWidth="1.25" />
              <ellipse
                rx={r * 0.95}
                ry={r * 0.22}
                cy={r * 0.21}
                fill="none"
                stroke="#ffeda9"
                strokeDasharray=".9 .84"
                strokeWidth=".75"
              />
              <ellipse rx={r * 0.81} ry={r * 0.2} cy={-r * 0.61} fill="#fec6b6" opacity=".48" />
            </g>
          ))}
          <Lamp y={-100} r={1.25} />
        </>
      )
    case 'canton':
      return (
        <>
          <Tower
            sides={10}
            rings={[
              [0, 17],
              [31, 11, 0.15],
              [53, 8.4, 0.52],
              [80, 13, 0.93],
              [87, 14, 1.05],
            ]}
          />
          <path d="M0 -84V-100" stroke="currentColor" strokeWidth="2" />
          <Lamp y={-100} />
        </>
      )
    case 'clock':
      return (
        <>
          <Tower
            sides={4}
            rings={[
              [0, 48],
              [13, 48],
              [17, 52],
              [21, 43],
            ]}
          />
          {[-1, 1].map((d) => (
            <g key={d} transform={'scale(' + d + ' 1)'}>
              <path d="M0 -12L48 -32V-17L0 4Z" fill={d > 0 ? '#132139' : '#264768'} />
              {[11, 21, 31, 41].map((x) => (
                <path
                  key={x}
                  d={'M' + x + ' ' + (-x * 0.42 - 9) + 'v9'}
                  stroke="#f0c587"
                  strokeWidth="3"
                  opacity=".7"
                />
              ))}
            </g>
          ))}
          <Tower
            sides={4}
            rings={[
              [14, 15],
              [62, 15],
              [68, 18],
              [72, 14],
              [87, 4],
              [100, 0],
            ]}
          />
          {[-1, 1].map((d) => (
            <g key={d} transform={'scale(' + d + ' 1) translate(7 -51) skewY(-20)'}>
              <ellipse rx={6.4} ry={7} fill="#e9c38d" />
              <path d="M0 -6V0L4 1" fill="none" stroke="#36475c" strokeWidth={1.6} />
            </g>
          ))}
          <Lamp y={-100} />
        </>
      )
    case 'shell':
      return (
        <>
          <Tower
            sides={12}
            rings={[
              [0, 52],
              [10, 48],
              [20, 39],
            ]}
          />
          {[-1, 1].map((d) => (
            <g key={d} transform={'scale(' + d + ' 1)'}>
              <path
                d="M0 7Q-15 -63 67 -66Q62 -25 0 7"
                fill={d > 0 ? '#29435f' : '#406382'}
                stroke="#77a5c4"
              />
              {[0, 1, 2, 3, 4].map((i) => (
                <path
                  key={i}
                  d={'M0 6Q' + (i * 10 - 8) + ' ' + (-60 + i * 8) + ' 65 -65'}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={0.95}
                />
              ))}
              <Lamp x={66} y={-65} />
            </g>
          ))}
        </>
      )
    case 'lotus':
      return (
        <>
          <Tower
            sides={12}
            rings={[
              [0, 58],
              [9, 48],
              [13, 57],
            ]}
          />
          {[-1, 1].map((d) => (
            <g key={d} transform={'scale(' + d + ' 1)'}>
              {[-17, -1, 21].map((a, i) => (
                <g key={a} transform={'rotate(' + a + ' 0 -8) scale(' + (1 - i * 0.09) + ')'}>
                  <path
                    d="M0 -3Q-15 -54 31 -82Q41 -22 0 -3Z"
                    fill={['#215675', '#347381', '#357f8e'][i]}
                    stroke="#a8e2ce"
                    strokeWidth="1.5"
                  />
                  <path d="M1 -3Q21 -51 31 -82" stroke="currentColor" strokeWidth="1" fill="none" />
                  <Lamp x={31} y={-81} />
                </g>
              ))}
            </g>
          ))}
        </>
      )
    case 'terrace':
      return (
        <>
          <Tower
            sides={4}
            rings={[
              [0, 70],
              [9, 65],
              [14, 72],
            ]}
          />
          {[-1, 1].map((d) => (
            <g key={d} transform={'translate(' + d * 44 + ' -12) scale(.42 .36)'}>
              <Pagoda kind="bell" />
            </g>
          ))}
          <g transform="translate(0 -6) scale(1 .95)">
            <Pagoda kind="pavilion" />
          </g>
        </>
      )
    case 'stupa':
    case 'gate':
    case 'bell':
    case 'pagoda':
    case 'pavilion':
      return <Pagoda kind={kind} />
    case 'wheel':
      return (
        <g transform="rotate(-8)">
          <path d="M-20 0L1 -48L20 0M-6 0L1 -48L8 0" fill="none" stroke="#53718c" strokeWidth="3" />
          <g transform="translate(0 -55) scale(.78 1)">
            {Array.from({ length: 12 }, (_, i) => (
              <path
                key={i}
                transform={'rotate(' + i * 15 + ')'}
                d="M0 -41V41"
                stroke="#587797"
                strokeWidth=".94"
              />
            ))}
            <circle r="42" stroke="currentColor" strokeWidth="4" fill="none" />
            <circle r="42" stroke="#fcdab3" strokeDasharray="3 7" strokeWidth="4.3" fill="none" />
            <Lamp r={4} />
          </g>
        </g>
      )
    case 'arch':
      return (
        <>
          {[-1, 1].map((d) => (
            <g key={d} transform={'scale(' + d + ' 1)'}>
              <Tower
                sides={4}
                rings={[
                  [1, 13, 0, 25],
                  [60, 14, 0, 23],
                  [77, 16, 0, 16],
                  [90, 17, 0, 12],
                  [94, 14, 0, 10],
                ]}
              />
              <path
                d="M12 0L10 -59Q10 -76 -1 -77M39 0L37 -60Q36 -95 0 -92"
                stroke="#91cddf"
                strokeWidth="1.5"
                fill="none"
              />
            </g>
          ))}
        </>
      )
    case 'twin':
    case 'sail':
      return (
        <>
          {[-1, 1].map((d, i) => (
            <g key={d} transform={'scale(' + d + ' 1)'}>
              <Tower
                sides={5}
                rings={[
                  [0, 14, 0, 19],
                  [49, 12, 0, 16],
                  [i ? 84 : 96, 9, 0, 20],
                ]}
              />
            </g>
          ))}
          {kind === 'sail' ? (
            <g transform="rotate(-9 0 -60)">
              <Tower
                rings={[
                  [56, 41],
                  [65, 41],
                ]}
                sides={4}
              />
            </g>
          ) : (
            <path d="M0 0V-66" stroke="currentColor" strokeWidth="3" />
          )}
        </>
      )
    case 'lily':
    case 'port':
    case 'torch':
      return (
        <>
          {[-1, 1].map((d) => (
            <g key={d} transform={'scale(' + d + ' 1)'}>
              <Tower
                sides={5}
                rings={[
                  [0, 17],
                  [40, 9, 0.1, 15],
                  [75, 3, 0.2, 27],
                  [90, 0, 0.3, 42],
                ]}
              />
            </g>
          ))}
          <Tower
            sides={7}
            rings={[
              [0, 19],
              [28, 17, 0.2],
              [59, 6, 0.4],
              [83, 0, 0.6],
            ]}
          />
          {kind === 'torch' && (
            <path
              d="M-12 0Q36 -39 1 -84Q-41 -45 18 -27L-9 -62"
              fill="none"
              stroke="#d57058"
              strokeWidth="9"
            />
          )}
        </>
      )
    case 'drum':
      return (
        <Tower
          sides={14}
          rings={Array.from({ length: 16 }, (_, i) => [i * 6, 20 + Math.cos(i * 0.42) * 4])}
        />
      )
    case 'finance':
      return (
        <Tower
          sides={8}
          rings={[
            [0, 16],
            [55, 13],
            [83, 9],
            [99, 2],
          ]}
        />
      )
    case 'spire':
      return (
        <>
          <Tower
            sides={5}
            rings={[
              [0, 20],
              [49, 13, 0, -4],
              [56, 12, 0, 3],
              [79, 9, 0, 5],
              [86, 6, 0, 5],
            ]}
          />
          <path d="M4 -85V-100" stroke="currentColor" strokeWidth="2" />
          <Lamp x={4} y={-100} />
        </>
      )
  }
}
export function Landmarks({ district, miniature = false }: { district: District; miniature?: boolean }) {
  const [kind, x, y, height] = district.landmark
  return (
    <g
      data-landmark={kind}
      transform={'translate(' + x + ' ' + y + ') scale(' + height / 100 + ')'}
      color={district.light}
      opacity={miniature ? 1 : 0.96}
    >
      {miniature && <ellipse rx="105" ry="92" cy="-32" fill="url(#city-halo)" opacity=".58" />}
      <ellipse rx="57" cy="3" ry="18" fill="#040c18" fillOpacity=".8" />
      <ellipse rx="52" ry="16" stroke="#83cff2" strokeWidth=".8" fill="#1f3852" opacity=".85" />
      {!miniature && (
        <>
          <ellipse rx="46" ry="14" fill="none" stroke="#ffd598" strokeDasharray=".75 2.2" strokeWidth=".88" />
          <ellipse rx="33" ry="11" fill="#091d33" stroke="currentColor" strokeWidth=".9" opacity=".6" />
        </>
      )}
      {kind === 'pearl' && (
        <>
          <g transform="translate(52 36) scale(1.1)">
            <Tower
              rings={[
                [0, 18],
                [26, 16, 0.21],
                [58, 13, 0.63],
                [75, 12, 0.96],
                [80, 10, 1.1],
              ]}
            />
            <Lamp y={-81} />
          </g>
          <g transform="translate(85 20)">
            <Tower
              sides={4}
              rings={[
                [0, 14],
                [53, 9],
                [65, 8],
              ]}
            />
            <path d="M-5 -58L-3 -50H3L5 -58Z" fill="#0f2032" stroke="#5b8caa" strokeWidth=".65" />
          </g>
        </>
      )}
      <Shape kind={kind} />
    </g>
  )
}

export function CityBridges({ district }: { district: District }) {
  return (
    <>
      {district.bridge?.map(([x, y, angle, radius = district.span * 1.6], i) => {
        return (
          <Fragment key={i}>
            <g
              transform={`translate(${x} ${y}) rotate(${angle}) scale(${radius / 30} ${Math.min(radius, 32) / 30})`}
            >
              <path d="M-30 2H30" strokeWidth="6" stroke="#060d18" />
              <path d="M-30 0H30" strokeWidth="5" stroke="#31485c" />
              <path d="M-30 0H30" strokeWidth=".6" stroke="#ffc98a" strokeDasharray="3 4" />
              <path d="M-21 0L-10 -7Q0 -1 10 -7L21 0" stroke="#52778e" strokeWidth="1.2" fill="none" />
              <path
                d="M-10 -7l6 6m-6-6 -6 6m26 -6 -6 6m6 -6 6 6"
                fill="none"
                strokeWidth=".45"
                stroke="#8db3c3"
              />
              <path d="M-10 2V-8M10 2V-8" strokeWidth="1.68" stroke="#709bb8" />
              <path d="M-29 2h58" strokeWidth=".8" stroke="#ffe4a0" strokeDasharray=".7 2.3" />
              <Lamp x={-10} y={-8} r={0.65} />
              <Lamp x={10} y={-8} r={0.65} />
            </g>
          </Fragment>
        )
      })}
    </>
  )
}
