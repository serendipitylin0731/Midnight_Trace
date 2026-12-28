import { localSignals, nearStations, projection } from '../../game/sight'
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Check, Hand, LogOut, Radio, Sparkles, Ghost } from 'lucide-react'
import { visiblePlayers } from '../../game/engine'
import { footprint } from '../../game/intel'
import type { GameState } from '../../game/types'
import type { Clip } from '../motion'
import { Models } from '../Models'
import { TacticalChart } from '../TacticalChart'
import { Face, teamColor } from '../shared'
import type { Instruction } from './training'

type Track = { id: string; hue: string; stops: string[] }
type Sector = { points: Record<string, [number, number]>; tracks: Track[] }
const inner: Sector = {
  points: {
    静安寺: [9, 40],
    南京西路: [26, 40],
    人民广场: [43, 40],
    南京东路: [67, 40],
    陆家嘴: [89, 38],
    天潼路: [77, 14],
    豫园: [55, 68],
    老西门: [36, 81],
  },
  tracks: [
    { id: '2', hue: '#8cdf5f', stops: ['静安寺', '南京西路', '人民广场', '南京东路', '陆家嘴'] },
    { id: '10', hue: '#d5a7ff', stops: ['天潼路', '南京东路', '豫园', '老西门'] },
  ],
}
const outer: Sector = {
  points: { 上海汽车城: [12, 71], 安亭: [30, 56], 兆丰路: [49, 56], 光明路: [67, 38], 花桥: [86, 38] },
  tracks: [{ id: '11', hue: '#e27481', stops: ['上海汽车城', '安亭', '兆丰路', '光明路', '花桥'] }],
}
export function TrainingBoard({
  s,
  part,
  prompt,
  route,
  clip,
  active,
  onStation,
  center,
  choose,
}: {
  s: GameState
  part: number
  prompt: Instruction
  route: string[]
  clip: Clip | null
  active: string
  onStation: (n: string) => void
  center: string
  choose: (n: string) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const [flat, fallback] = useState(false)
  const [size, resize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = host.current!
    const update = () => resize({ w: el.clientWidth, h: el.clientHeight })
    const observer = new ResizeObserver(update)
    update()
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const sector = part === 3 ? outer : inner
  const side = part === 2 ? 'hunter' : 'runner'
  const view = visiblePlayers(s, side)
  const area = prompt.action === 'scan'
  const observer = s.players[s.turn]
  const near =
    side === 'hunter' && observer.side === 'hunter' && !s.winner
      ? nearStations(s.map, observer)
      : new Map<string, number>()
  const signals = localSignals(s, observer, near)
  const legal = projection(s.map, observer)
  const screen = Object.fromEntries(
    Object.entries(sector.points).map(([key, [x, y]]) => [
      key,
      { x: (x * size.w) / 100, y: (y * size.h) / 100 },
    ]),
  )
  const deployed = prompt.action !== 'deploy'
  const pawns = view.filter((p) => screen[p.station] && deployed)
  const path = (names: string[]) => names.map((n) => sector.points[n].join(',')).join(' ')
  const zoom = Math.min(1.5, Math.max(0.53, Math.min(size.h / 408, size.w / 510)))
  return (
    <div className="training-surface" ref={host}>
      {area ? (
        <TacticalChart
          map={s.map}
          exits={s.exits}
          meetings={s.meetings}
          options={Object.keys(s.map.stations)}
          pins={view.map((p) => ({ station: p.station, color: teamColor[p.side], label: p.id.slice(-1) }))}
          scope={legal}
          signals={signals}
          focus={[...legal.keys()]}
          area={center && legal.has(center) ? footprint(s, { kind: 'focus', center }) : null}
          target={center}
          accent="#5ff4cf"
          pick={choose}
          scanning
          showCoverage
          label="选择训练扫描圆心"
        />
      ) : (
        <>
          <div className="training-horizon" />
          <div className="training-grid" />
          <div className="training-key">
            {sector.tracks.map((t) => (
              <span key={t.id}>
                <i style={{ background: t.hue }} />
                {t.id} 号线
              </span>
            ))}
          </div>
          <svg className="training-rail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            {sector.tracks.map((t) => (
              <g key={t.id}>
                <polyline points={path(t.stops)} stroke="#03162e" strokeWidth="19" />
                <polyline points={path(t.stops)} stroke={t.hue} strokeWidth="11" />
                <polyline points={path(t.stops)} stroke="#f0faff99" strokeWidth="1.8" />
              </g>
            ))}
            {route.length > 1 && (
              <polyline
                className="lesson-route"
                points={path(route)}
                strokeWidth="5"
                stroke="#fff5ac"
                strokeDasharray="7 12"
              />
            )}
          </svg>
          {Object.entries(sector.points).map(([n, [x, y]]) => {
            const guide = prompt.station === n,
              contact = s.meetings.includes(n),
              exit = s.exits.includes(n),
              chance = s.chances.includes(n) && !s.claimed[side].includes(n)
            const used = part === 3 && n === '花桥' && s.players[0].escaped
            const echo = side === 'runner' && s.intel.echoes.some((e) => e.station === n)
            const actor = pawns.find((p) => p.station === n)
            const hue = exit
              ? '#ffca40'
              : contact
                ? '#60beff'
                : chance
                  ? '#cd9cff'
                  : actor
                    ? teamColor[actor.side]
                    : route.includes(n)
                      ? '#ffe07f'
                      : '#bfdaed'
            const style = { left: x + '%', top: y + '%', '--station': hue } as CSSProperties
            return (
              <button
                className={
                  'training-stop' +
                  (guide ? ' guided' : '') +
                  (route.includes(n) ? ' along' : '') +
                  (used ? ' departed' : '')
                }
                style={style}
                key={n}
                data-station={n}
                data-sight={near.has(n) ? (signals.includes(n) ? 'signal' : 'clear') : undefined}
                aria-label={
                  n +
                  (guide ? ' · 教学指引' : '') +
                  (near.has(n) ? (signals.includes(n) ? ' · 有信号' : ' · 无信号') : '')
                }
                onClick={() => onStation(n)}
              >
                <span className="lesson-node">
                  {exit ? <LogOut /> : contact ? <Radio /> : chance ? <Sparkles /> : used ? <Check /> : null}
                </span>
                <b>
                  {n}
                  {actor?.hidden && <small>隐身</small>}
                </b>
                {signals.includes(n) && <span className="lesson-signal">!</span>}
                {guide ? (
                  <span className="lesson-finger">
                    <Hand size={19} />
                  </span>
                ) : echo ? (
                  <span className="lesson-echo">
                    <Ghost />
                    假人
                  </span>
                ) : null}
              </button>
            )
          })}
          {size.w > 0 &&
            (flat ? (
              <>
                {pawns.map((p) => (
                  <div
                    key={p.id}
                    style={{
                      left: screen[p.station].x,
                      top: screen[p.station].y,
                      borderColor: teamColor[p.side],
                    }}
                    className="training-token"
                  >
                    <Face id={p.role} />
                  </div>
                ))}
              </>
            ) : (
              <Models
                {...size}
                clip={clip}
                suspended={false}
                units={pawns}
                active={active}
                screen={screen}
                scale={zoom}
                onError={() => fallback(true)}
              />
            ))}
        </>
      )}
    </div>
  )
}
