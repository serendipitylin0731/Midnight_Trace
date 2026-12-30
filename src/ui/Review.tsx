import { coverage, reportText } from '../game/intel'
import { memo, useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Scan,
  Flag,
  Crosshair,
} from 'lucide-react'
import { lineName } from '../game/rail'
import { roles } from '../game/roles'
import type { BoardMap, GameState } from '../game/types'
import { frameAt, type Footage, type TravelStep } from './review'
import { Dialog, Face, usePortrait, teamColor, pad } from './shared'
import { trackPath } from './layout'
import { districts } from './districts'
import './review.css'

function trail(map: BoardMap, names: string[], loop = false) {
  return trackPath(
    names.map((k) => ({ x: map.stations[k][0], y: map.stations[k][1] })),
    loop,
  )
}
const Base = memo(function Base({ map }: { map: BoardMap }) {
  const city = districts[map.name]
  return (
    <>
      <defs>
        <pattern
          id="play-grid"
          width="25"
          height="25"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(19)"
        >
          <path d="M0 25V0H25" stroke="#758bb4" opacity=".14" strokeWidth=".6" fill="none" />
        </pattern>
      </defs>
      <rect x="-1000" y="-1000" width="3000" height="2700" fill="url(#play-grid)" />
      {city && <path d={city.water} fill="none" stroke="#153953" strokeWidth={city.span} />}
      <g fill="none" strokeWidth="2.2" strokeLinecap="round" opacity=".37">
        {map.lines.map((l) => (
          <path key={l.id} d={trail(map, l.stops, l.loop)} stroke={l.color} />
        ))}
      </g>
      <g fill="#a8c8e6" opacity=".5">
        {Object.entries(map.stations).map(([n, [x, y]]) => (
          <circle key={n} cx={x} cy={y} r="1.2" />
        ))}
      </g>
    </>
  )
})

function bounds(map: BoardMap, names: string[], follow: boolean) {
  if (!follow) return [-8, -8, 1016, 756]
  const xs = names.map((n) => map.stations[n][0]),
    ys = names.map((n) => map.stations[n][1])
  const span = (v: number[]) => Math.max(...v) - Math.min(...v)
  const width = Math.max(205, span(xs) * 1.35 + 65, (span(ys) * 1.3 + 55) * 1.55)
  const height = width / 1.55
  return [Math.min(...xs) + (span(xs) - width) / 2, Math.min(...ys) + (span(ys) - height) / 2, width, height]
}
function route(key: number, s: GameState, step: TravelStep, hot: boolean, scale: number) {
  if (step.stops.length < 2) return null
  const side = s.players[step.turn].side
  const color = teamColor[side]
  const path = trail(s.map, step.stops)
  return (
    <g key={key} fill="none" strokeLinecap="round" strokeLinejoin="round">
      {hot && <path d={path} stroke="#020916" strokeWidth={10 * scale} />}
      <path
        className={hot ? 'active-trace' : ''}
        d={path}
        stroke={color}
        strokeWidth={(hot ? 6 : 3) * scale}
        pathLength="1"
        opacity={hot ? 1 : 0.54}
      />
    </g>
  )
}
function Scene({
  s,
  history,
  frame,
  follow,
  filter,
}: {
  s: GameState
  history: Footage
  frame: number
  follow: boolean
  filter: number
}) {
  const item = history.steps[frame]
  const { map, players } = s
  const result = frameAt(history, s.initialExits, frame)
  const scan = item.scan !== undefined ? s.intel.reports[item.scan] : null
  const zone = scan ? coverage(map, scan) : []
  const range = bounds(map, scan ? zone : item.stops, follow)
  if (follow && scan && scan.kind !== 'line') {
    const [x, y] = map.stations[scan.center]
    const h = scan.radius * 2.5
    range.splice(0, 4, x - h * 0.775, y - h * 0.5, h * 1.55, h)
  }
  const scale = range[2] / 620
  const actor = players[item.turn]
  const patrol = actor.side === 'hunter' ? history.patrols?.find((f) => f.round === item.round) : undefined
  const ends = item.stops.at(-1)!
  const [x, y] = map.stations[ends]
  const [u, v] = map.stations[item.stops[0]]
  const color = teamColor[actor.side]
  const face = usePortrait(actor.role)
  return (
    <svg
      className="review-map"
      viewBox={range.join(' ')}
      role="img"
      aria-label={scan ? reportText(scan, map) : roles[actor.role].name + ' 从' + item.stops[0] + '到' + ends}
    >
      <Base map={map} />
      {patrol?.hot.map((c) => (
        <circle
          className="replay-patrol"
          key={c.center}
          cx={map.stations[c.center][0]}
          cy={map.stations[c.center][1]}
          r={c.radius}
          stroke="#ff9b60"
          strokeWidth={1.5 * scale}
          fill="#ff9b60"
          fillOpacity={0.11}
        />
      ))}
      {s.meetings.map((n) => (
        <rect
          key={n}
          transform={'translate(' + map.stations[n].slice(0, 2).join(' ') + ') rotate(45)'}
          x={-4 * scale}
          y={-4 * scale}
          width={8 * scale}
          height={8 * scale}
          stroke="#62dcff"
          strokeWidth={2 * scale}
          fill="#163753"
        />
      ))}
      {scan && (
        <g className="replay-scan" stroke="#5ff4cf" strokeWidth={1.7 * scale}>
          {scan.kind === 'line' && (
            <path d={trail(map, zone)} fill="none" strokeWidth={4 * scale} strokeLinecap="round" />
          )}
          {scan.kind !== 'line' && (
            <circle
              cx={map.stations[scan.center][0]}
              cy={map.stations[scan.center][1]}
              r={scan.radius}
              fill="#5ff4cf"
              fillOpacity=".11"
            />
          )}
          {zone.map((n) => (
            <circle
              key={n}
              cx={map.stations[n][0]}
              cy={map.stations[n][1]}
              r={(n === scan.center ? 9 : 4) * scale}
              fill="#5ff4cf"
              fillOpacity=".3"
            />
          ))}
        </g>
      )}
      {result.gates.map((k) => (
        <rect
          key={k}
          x={-5 * scale}
          y={-5 * scale}
          width={10 * scale}
          height={10 * scale}
          rx={2 * scale}
          fill="#ffda48"
          stroke="#0b1322"
          strokeWidth={2 * scale}
          transform={'translate(' + map.stations[k].slice(0, 2).join(' ') + ') rotate(45)'}
        />
      ))}
      {history.steps
        .slice(0, frame)
        .map((r, i) => (filter < 0 || filter === r.turn ? route(i, s, r, false, scale) : null))}
      {result.positions.map((n, i) =>
        n && i !== item.turn ? (
          <g
            key={i}
            transform={'translate(' + map.stations[n].slice(0, 2).join(' ') + ') scale(' + scale + ')'}
          >
            <circle r={9.4} stroke="#07111f" strokeWidth="2" fill={teamColor[players[i].side]} />
            <text y="4" textAnchor="middle" fontSize="11" fontWeight="900" fill="#07111f">
              {i < s.settings.runners ? i + 1 : i + 1 - s.settings.runners}
            </text>
          </g>
        ) : null,
      )}
      {route(frame, s, item, true, scale)}
      <circle cx={u} cy={v} r={4 * scale} fill="#fff" stroke={color} strokeWidth={2 * scale} />
      {follow && Math.hypot(x - u, y - v) > scale * 92 && (
        <text
          x={u}
          y={v + scale * 23}
          textAnchor="middle"
          fontSize={scale * 13}
          stroke="#07101c"
          strokeWidth={scale * 4}
          paintOrder="stroke"
          fill="#cfdeef"
        >
          {item.stops[0]}
        </text>
      )}
      <g transform={'translate(' + x + ' ' + y + ') scale(' + scale + ')'}>
        <circle r="15" stroke={color} fill="none" strokeWidth="1.5" opacity=".6" />
        <circle r="6" fill={color} stroke="#05101c" strokeWidth="2" />
        <path d="M-6 -13L0 -6L6 -13" fill={color} />
        <circle cy="-32" r="20" fill="#0a1520" stroke={color} strokeWidth="3" />
        <clipPath id="review-piece">
          <circle cy="-32" r="19.2" />
        </clipPath>
        <image
          href={face.url}
          clipPath="url(#review-piece)"
          width={40 * face.width}
          height={60 * face.width}
          x={-20 - face.x * 40}
          y={-52 - face.y * 40}
        />
        <text
          y="29"
          textAnchor="middle"
          fontSize="15"
          stroke="#07101c"
          strokeWidth="5"
          paintOrder="stroke"
          strokeLinejoin="round"
          fontWeight="800"
          fill="white"
        >
          {ends}
        </text>
      </g>
    </svg>
  )
}
export function Review({ s, history, back }: { s: GameState; history: Footage; back: () => void }) {
  const [filter, choose] = useState(-1)
  const [follow, focus] = useState(true)
  const [playing, play] = useState(false)
  const [speed, rate] = useState(1)
  const frames = useMemo(
    () =>
      history.steps.flatMap((step, i) =>
        filter < 0 || step.turn === filter || step.out === filter ? [i] : [],
      ),
    [history, filter],
  )
  const [at, seek] = useState(0)
  const end = frames.length - 1
  useEffect(() => {
    if (!playing) return
    if (at >= end) {
      play(false)
      return
    }
    const id = window.setTimeout(() => seek(at + 1), 1550 / speed)
    return () => clearTimeout(id)
  }, [at, end, playing, speed])
  if (!s.winner || !frames.length) return null
  function go(n: number) {
    play(false)
    seek(Math.max(0, Math.min(end, n)))
  }
  function select(i: number) {
    choose(i)
    go(0)
  }
  const frame = frames[at],
    step = history.steps[frame]
  const area = step.scan === undefined ? undefined : s.intel.reports[step.scan]
  const p = s.players[step.turn],
    caught = step.out === undefined ? null : s.players[step.out]
  const patrol = p.side === 'hunter' ? history.patrols?.find((f) => f.round === step.round) : undefined
  return (
    <Dialog wide title={s.map.title + ' · 路线复盘'} close={back}>
      <div className="scroll-inner replay">
        <div className="replay-picks" aria-label="筛选特员">
          <button className={filter === -1 ? 'chosen' : ''} onClick={() => select(-1)}>
            全部
          </button>
          {s.players.map((player, i) => (
            <button
              key={player.id}
              aria-label={'只看' + roles[player.role].name}
              title={roles[player.role].name}
              disabled={!history.steps.some((h) => h.turn === i || h.out === i)}
              className={filter === i ? 'chosen' : ''}
              onClick={() => select(i)}
            >
              <Face id={player.role} />
            </button>
          ))}
        </div>
        <div className="replay-stage">
          <Scene {...{ s, history, frame, follow, filter }} />
          <span className="play-time">
            R{pad(step.round)} <small>第 {frame + 1} 次行动</small>
          </span>
          <button className="change-frame" onClick={() => focus(!follow)}>
            {follow ? <Maximize2 size={14} /> : <Scan size={14} />}
            {follow ? '看全网' : '跟随'}
          </button>
        </div>
        <div className="replay-leg">
          <Face id={p.role} />
          <div>
            <b>
              <span style={{ color: teamColor[p.side] }}>{roles[p.role].name}</span> {step.stops[0]}
              {step.stops.length > 1 && (
                <>
                  <ArrowRight size={14} />
                  {step.stops.at(-1)}
                </>
              )}
            </b>
            <small>
              {step.scan !== undefined
                ? reportText(s.intel.reports[step.scan], s.map)
                : step.lines.length
                  ? step.lines.map((l) => lineName(l, s.map)).join(' → ')
                  : step.deposit
                    ? '预付换乘 ' + step.deposit + ' 点'
                    : '原地待命'}{' '}
              {area
                ? ' · 覆盖 ' + coverage(s.map, area).length + ' 站 · ' + area.cost + ' 点情报'
                : ' · ' + (step.stops.length - 1) + ' 站'}
            </small>
          </div>
          {caught ? (
            <em className="caught">
              <Crosshair size={15} />
              抓获{roles[caught.role].name}
            </em>
          ) : step.escaped ? (
            <em className="exit-ok">
              <Flag size={15} />
              撤离
            </em>
          ) : step.meeting ? (
            <em style={{ color: '#62dcff' }}>◆ 完成联络</em>
          ) : null}
        </div>
        {(step.tactic || patrol) && (
          <div className="replay-tactic">
            {step.tactic && (
              <span>
                电脑路线 · {step.tactic.action}
                {step.tactic.target ? ' · 方向 ' + step.tactic.target : ''}
              </span>
            )}
            {patrol && (
              <strong>
                巡检 {patrol.hot.length} / {patrol.total} 圈有信号
              </strong>
            )}
          </div>
        )}
        {step.debrief && (
          <div className="replay-breakdown">
            <b>赛后还原</b>
            <span>可见 {step.debrief.visible} 人</span>
            <span>隐身 {step.debrief.cloaked} 人</span>
            <span>假信号 {step.debrief.decoys} 个</span>
          </div>
        )}
        {step.stops.length > 2 && (
          <details className="replay-hops">
            <summary>途经 {step.stops.length - 2} 站</summary>
            <p>{step.stops.join(' → ')}</p>
          </details>
        )}
        <div className="replay-slider">
          <input
            type="range"
            aria-label="复盘进度"
            min={0}
            max={end}
            step={1}
            value={at}
            onChange={(e) => go(Number(e.currentTarget.value))}
          />
          <span>
            {at + 1} / {frames.length}
          </span>
        </div>
        <div className="replay-actions">
          <button className="link-btn" onClick={back}>
            <ChevronLeft size={15} />
            结算
          </button>
          <button aria-label="上一步" onClick={() => go(at - 1)} disabled={at === 0}>
            <ChevronLeft size={17} />
          </button>
          <button
            className="primary"
            aria-label={playing ? '暂停复盘' : '播放复盘'}
            onClick={() => {
              if (at === end) seek(0)
              play(!playing)
            }}
          >
            {playing ? <Pause size={17} /> : at === end ? <RotateCcw size={17} /> : <Play size={17} />}
          </button>
          <button aria-label="下一步" disabled={at === end} onClick={() => go(at + 1)}>
            <ChevronRight size={17} />
          </button>
          <button
            className="replay-rate"
            aria-label={'复盘速度 ' + speed + ' 倍'}
            onClick={() => rate(speed === 4 ? 1 : speed * 2)}
          >
            {speed}×
          </button>
        </div>
        <p>
          按头像筛选行动和被捕时刻。数字为各队席位，黄色菱形为当时仍开放的出口。复盘仅在结算后开放，开新局即替换。
        </p>
      </div>
    </Dialog>
  )
}
