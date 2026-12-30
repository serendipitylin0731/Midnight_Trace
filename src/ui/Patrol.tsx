import { useState, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { LocateFixed, Radar, ScanLine, Signal, Eye, EyeOff } from 'lucide-react'
import { coverage, type PatrolCircle, type PatrolFrame } from '../game/intel'
import type { GameState } from '../game/types'
import { visiblePlayers } from '../game/engine'
import type { Point } from './layout'
import { Dialog, teamColor } from './shared'
import { TacticalChart } from './TacticalChart'
import './patrol.css'

type Lens = 'all' | 'hot' | 'off'
type Area = { frame: { w: number; h: number }; positions: Record<string, Point> }

export function projectCircle(c: PatrolCircle, { frame, positions }: Area) {
  const { x, y } = positions[c.center]
  const rx = (c.radius * frame.w) / 1000,
    ry = (c.radius * frame.h) / 740
  return { x, y, rx, ry }
}

export function PatrolMarks({ patrol, frame, positions, lens }: Area & { patrol: PatrolFrame; lens: Lens }) {
  if (lens === 'off') return null
  return (
    <g className="patrol-marks" pointerEvents="none" aria-hidden="true">
      {patrol.circles.map((c) => {
        if (!c.count && lens === 'hot') return null
        const { x, y, rx, ry } = projectCircle(c, { frame, positions })
        const hot = !!c.count
        const tint = hot ? '#ff9758' : '#76b5db'
        return (
          <g key={c.center} transform={`translate(${x} ${y})`} data-patrol={hot ? 'signal' : 'clear'}>
            <ellipse
              rx={rx}
              ry={ry}
              fill={tint}
              fillOpacity={hot ? 0.11 : 0.025}
              stroke={tint}
              strokeOpacity={hot ? 0.98 : 0.48}
              strokeDasharray={hot ? undefined : '3 5'}
              strokeWidth={hot ? 1.65 : 1}
              vectorEffect="non-scaling-stroke"
            />
            {hot && (
              <ellipse
                rx={rx}
                ry={ry}
                fill="none"
                stroke={tint}
                strokeOpacity=".27"
                strokeWidth="6"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </g>
        )
      })}
    </g>
  )
}

function PatrolReport({
  s,
  patrol,
  close,
  locate,
}: {
  s: GameState
  patrol: PatrolFrame
  close: () => void
  locate: (c: PatrolCircle, station?: string) => void
}) {
  const prior = s.intel.patrols?.find((frame) => frame.round === s.round - 1)
  const [past, review] = useState(false)
  const frame = past && prior ? prior : patrol
  const list = [...frame.circles].sort((a, b) => b.count - a.count)
  const [selected, select] = useState<PatrolCircle>()
  const area = selected?.round === frame.round ? selected : list[0]
  const members = coverage(s.map, area)
  const searched = new Set(past ? [] : s.intel.checked?.stops)
  const remaining = members.filter((n) => !searched.has(n))
  const checked = members.filter((n) => searched.has(n))
  const arrests = past ? [] : (s.intel.checked?.arrests.filter((n) => members.includes(n)) ?? [])
  const pins = visiblePlayers(s, 'hunter').map((p) => ({
    station: p.station,
    label: p.id.slice(-1),
    color: teamColor[p.side],
  }))
  const [station, pick] = useState('')
  const hot = list.filter((c) => c.count > 0)
  function showStation(name: string) {
    pick(name)
    const hit = list.find((c) => coverage(s.map, c).includes(name))
    if (hit) select(hit)
  }
  return (
    <Dialog
      wide
      title={'全网巡检 · 第 ' + frame.round + (past ? ' 轮回顾' : ' 轮')}
      close={close}
      actions={
        <span className="signal-meter">
          <Radar size={16} />
          自动回报 · 免费
        </span>
      }
    >
      <div className="scan-room patrol-room">
        <div className="scan-plot">
          <TacticalChart
            key={frame.round + '-' + area.center}
            map={s.map}
            exits={s.exits}
            tickets={s.ops.checkpoints}
            meetings={s.meetings}
            options={members}
            pins={past ? [] : pins}
            area={area}
            target={station || area.center}
            label="查看巡检区域与车站"
            accent={area.count ? '#ff9e5b' : '#8fcbff'}
            pick={showStation}
            focus={members}
            scanning
            showCoverage
          />
          <div className="scope-footer">
            <b>
              {station
                ? station + (members.includes(station) ? ' · 圈内' : ' · 巡检圈外')
                : area.center + ' · ' + members.length + ' 站'}
            </b>
            <button className="secondary" onClick={() => locate(area, station)}>
              <LocateFixed size={15} />
              {station ? '定位车站' : past ? '查看附近' : '定位到棋盘'}
            </button>
          </div>
        </div>
        <section className="scan-controls">
          {prior && (
            <div className="patrol-time">
              {[patrol, prior].map((f) => (
                <button
                  key={f.round}
                  aria-pressed={frame === f}
                  onClick={() => {
                    review(f === prior)
                    pick('')
                    select(undefined)
                  }}
                >
                  {f === prior ? '上轮' : '本轮'} · R{f.round}
                </button>
              ))}
            </div>
          )}
          <div className="patrol-summary">
            <strong>
              <Signal size={16} /> {hot.length} 圈有信号 <small> / 共 {list.length} 圈</small>
            </strong>
            <p>
              {past
                ? '仅回顾上轮信号。目标可能已移出范围，出口按本轮显示。'
                : '巡检记录行动前的信号数，包含假人，隐身者不计。圈心只用来定位。'}
            </p>
          </div>
          <div className="patrol-list">
            {list.map((c) => (
              <button
                key={c.center}
                aria-pressed={area.center === c.center}
                data-hot={!!c.count}
                onClick={() => {
                  select(c)
                  pick('')
                }}
              >
                <span>{c.center}</span>
                <b>{c.count ? c.count + ' 个信号' : '无信号'}</b>
                {area.center === c.center && (
                  <small>
                    {remaining.length
                      ? remaining.map((n) => (
                          <span className="patrol-stop" key={n} data-selected={station === n}>
                            {n}
                          </span>
                        ))
                      : '本轮已查完该圈'}
                    {checked.length > 0 && (
                      <span className="patrol-checked">
                        已查 {checked.join('、')}
                        {arrests.length ? ' · 抓获 ' + arrests.length + ' 人' : ''}
                      </span>
                    )}
                  </small>
                )}
              </button>
            ))}
          </div>
        </section>
      </div>
    </Dialog>
  )
}

interface Props {
  s: GameState
  patrol: PatrolFrame
  lens: Lens
  setLens: (next: Lens) => void
  locate: (c: PatrolCircle, station?: string) => void
  intel: () => void
}
export function PatrolHud({ s, patrol, lens, setLens, locate, intel }: Props) {
  const [open, setOpen] = useState(false)
  const hits = patrol.circles.filter((c) => c.count > 0).length
  const name = lens === 'all' ? '全部巡检圈' : lens === 'hot' ? '仅有信号的圈' : '已隐藏巡检圈'
  const last = s.intel.reports.at(-1)
  return (
    <div className="history hud patrol-hud">
      <button
        className="patrol-read"
        data-hot={hits > 0}
        title="查看本轮全网巡检，不消耗行动点和情报"
        onClick={() => setOpen(true)}
      >
        <Radar size={16} /> 巡检 <b>{hits}</b>
        <span>/ {patrol.circles.length} 圈</span>
      </button>
      <button
        className="patrol-toggle"
        aria-label={name + '，切换巡检圈显示'}
        title={name + ' · 点击切换'}
        onClick={() => setLens(lens === 'all' ? 'hot' : lens === 'hot' ? 'off' : 'all')}
      >
        {lens === 'off' ? <EyeOff size={15} /> : lens === 'hot' ? <Signal size={15} /> : <Eye size={15} />}
      </button>
      {last && (
        <button
          className="intel-open"
          title={'手动扫描 · R' + last.round + ' ' + last.center + ' · ' + last.count + ' 个信号'}
          onClick={intel}
        >
          <ScanLine size={15} />
          <span>
            R{last.round} · {last.center}
          </span>
          {last.count}
        </button>
      )}
      {open &&
        createPortal(
          <PatrolReport
            s={s}
            patrol={patrol}
            close={() => setOpen(false)}
            locate={(c, station) => {
              setOpen(false)
              if (lens === 'off' || !c.count) setLens('all')
              locate(c, station)
            }}
          />,
          document.body,
        )}
    </div>
  )
}

type Rect = Point & { w: number; h: number }
// Place constant-size counters on the rim, clearing map labels and stations.
export function PatrolBadges({
  patrol,
  frame,
  positions,
  zoom,
  labels,
  numbers,
  k,
  screen,
  w,
  h,
}: Area & {
  patrol: PatrolFrame
  zoom: number
  labels: Record<string, Rect>
  numbers: (Point & { width: number })[]
  k: number
  screen: Record<string, Point>
  w: number
  h: number
}) {
  const badges = useMemo(() => {
    const occupied: Rect[] = [
      ...Object.values(labels),
      ...Object.values(positions).map((p) => ({ x: p.x - 8 * k, y: p.y - 8 * k, w: 16 * k, h: 16 * k })),
      ...numbers.map((p) => ({ x: p.x - (p.width * k) / 2, y: p.y - 9 * k, w: p.width * k, h: 18 * k })),
    ]
    return patrol.circles.flatMap((c) => {
      if (!c.count) return []
      const { x, y, rx, ry } = projectCircle(c, { frame, positions })
      const anchor = screen[c.center]
      const halfW = 18 / zoom,
        halfH = 10 / zoom
      let best = Infinity,
        at: Point | undefined
      for (let i = 0; i < 24; i++) {
        const dx = Math.sin((i * Math.PI) / 12) * rx,
          dy = -Math.cos((i * Math.PI) / 12) * ry
        const sx = anchor.x + dx * zoom,
          sy = anchor.y + dy * zoom
        const u = x + dx,
          v = y + dy
        if (sx < 19 || sx > w - 19 || sy < 10 || sy > h - 10) continue
        let penalty =
          (sy < 52 && (sx < 270 || sx > w - 260)) || (sy > h - 62 && (sx < w / 2 || sx > w - 175)) ? 600 : 0
        for (const b of occupied) {
          const width = Math.min(b.x + b.w, u + halfW) - Math.max(b.x, u - halfW)
          const height = Math.min(b.y + b.h, v + halfH) - Math.max(b.y, v - halfH)
          if (width > 0 && height > 0) penalty += width * height * zoom * zoom + 10
          if (penalty >= best) break
        }
        if (penalty < best) {
          best = penalty
          at = { x: u, y: v }
        }
        if (!penalty) break
      }
      if (!at) return []
      occupied.push({ x: at.x - halfW, y: at.y - halfH, w: halfW * 2, h: halfH * 2 })
      return [{ ...at, c }]
    })
  }, [patrol, frame.w, frame.h, positions, zoom, labels, numbers, k, screen, w, h])
  return (
    <g pointerEvents="none" aria-hidden="true">
      {badges.map(({ x, y, c }) => (
        <g key={c.center} transform={`translate(${x} ${y}) scale(${1 / zoom})`}>
          <path d="M-16 -8 H12 L16 -4 V8 H-12 L-16 4Z" fill="#392224" stroke="#ff9758" />
          <path d="M-10 3V0 M-7 3V-2 M-4 3V-4" stroke="#ff9758" strokeWidth="1.7" />
          <text x="6" y="4" textAnchor="middle" fontSize="11" fontWeight="900" fill="#ffdfb3">
            {c.count}
          </text>
        </g>
      ))}
    </g>
  )
}
