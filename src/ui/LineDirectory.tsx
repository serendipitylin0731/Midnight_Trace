import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { ArrowDownUp, Crosshair, LocateFixed, Map as MapIcon, Search, X, ChevronRight } from 'lucide-react'
import { changeFare, lineName, network, tariffs } from '../game/rail'
import type { BoardMap, Line } from '../game/types'
import { sites, type Site } from '../game/stories'
import { Dialog } from './shared'
import { findLines, routeRows, searchOrigin, isBranchTransfer } from './lineIndex'
import { trackPath } from './layout'
import './directory.css'

// Accept the current viewer's board markers, never the underlying claimed
// lists, hidden seats or other team's devices.
type Props = {
  map: BoardMap
  origin: string
  initial?: string
  modifier: number
  available: Record<string, Site>
  exits: string[]
  stamps: string[]
  meetings: string[]
  close: () => void
  jump: (n: string) => void
  highlight: (line: Line) => void
}
function RouteSketch({ map, current, origin }: { map: BoardMap; current: Line; origin: string }) {
  const paths = useMemo(
    () =>
      map.lines.map((l) => ({
        id: l.id,
        d: trackPath(
          l.stops.map((n) => ({ x: map.stations[n][0], y: map.stations[n][1] })),
          l.loop,
        ),
      })),
    [map],
  )
  const [x, y] = map.stations[origin]
  return (
    <svg
      className="route-sketch"
      viewBox="0 0 1000 740"
      fill="none"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden
    >
      {paths.map((l) => (
        <path key={l.id} d={l.d} stroke="#42556a" strokeWidth="9" />
      ))}
      <path d={paths.find((l) => l.id === current.id)?.d} stroke={current.color} strokeWidth="22" />
      <circle cx={x} cy={y} r="20" fill={current.color} stroke="white" strokeWidth="10" />
    </svg>
  )
}
export function LineDirectory({
  map,
  origin,
  initial,
  available,
  modifier,
  exits,
  stamps,
  meetings,
  close,
  jump,
  highlight,
}: Props) {
  const net = network(map)
  const [text, setText] = useState('')
  const [id, select] = useState(initial || net.lines.get(origin)?.[0]?.id || map.lines[0].id)
  const [anchor, setAnchor] = useState(origin)
  const [reverse, setReverse] = useState(false)
  const [special, setSpecial] = useState(false)
  const [history, setHistory] = useState<Array<{ id: string; anchor: string; reverse: boolean }>>([])
  const lines = findLines(map, text)
  const current = lines.find((l) => l.id === id) ?? lines[0]
  const point = current?.stops.includes(anchor)
    ? anchor
    : current?.stops.includes(origin)
      ? origin
      : current?.stops[0]
  const type = tariffs[current?.service ?? 'urban']
  const list = useRef<HTMLDivElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const container = list.current
    if (!container) return
    const reveal = () => {
      const row = container.querySelector<HTMLElement>('.route-anchor')
      container.scrollTop = row ? Math.max(0, row.offsetTop - container.clientHeight * 0.25) : 0
    }
    const observer = new ResizeObserver(reveal)
    observer.observe(container)
    reveal()
    return () => observer.disconnect()
  }, [current, point, reverse, special])
  useLayoutEffect(() => {
    const panel = menu.current
    if (!panel) return
    const reveal = () =>
      panel
        .querySelector<HTMLElement>('[aria-pressed="true"]')
        ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const observer = new ResizeObserver(reveal)
    observer.observe(panel)
    reveal()
    return () => observer.disconnect()
  }, [current, lines.length])
  function focus(line: Line, station = searchOrigin(map, line, text, origin)) {
    setText('')
    select(line.id)
    setReverse(false)
    setAnchor(station)
    setSpecial(false)
    setHistory([])
  }
  function change(line: Line, station: string) {
    focus(line, station)
    setHistory([...history.slice(-11), { id: current.id, anchor: point, reverse }])
  }
  function back() {
    const prev = history.at(-1)!
    select(prev.id)
    setAnchor(prev.anchor)
    setReverse(prev.reverse)
    setSpecial(false)
    setHistory(history.slice(0, -1))
  }
  return createPortal(
    <Dialog title={map.title + ' · 全网站序'} close={close} wide>
      <div className="line-directory">
        <div className="directory-search">
          <label>
            <Search size={15} />
            <input
              aria-label="按线路或车站筛选"
              placeholder="线路、站名或交通类型"
              value={text}
              onChange={(e) => {
                const q = e.target.value
                setText(q)
                const first = findLines(map, q)[0]
                if (first && q.trim()) select(first.id)
                setSpecial(false)
                setReverse(false)
                setHistory([])
                setAnchor(first ? searchOrigin(map, first, q, origin) : origin)
              }}
            />
          </label>
          {text && (
            <button aria-label="清除筛选" onClick={() => setText('')}>
              <X size={15} />
            </button>
          )}
          <span>{lines.length} 条交路</span>
        </div>
        <div className="directory-body">
          <div className="directory-menu" ref={menu} role="group" aria-label="选择交路">
            {lines.map((line) => (
              <button key={line.id} aria-pressed={current === line} onClick={() => focus(line)}>
                <i style={{ background: line.color }} />
                {lineName(line.id, map)}
              </button>
            ))}
          </div>
          {!current ? (
            <p className="directory-empty">未找到交路，试试输入车站名或「地铁」。</p>
          ) : (
            <div className="directory-focus" style={{ '--accent': current.color } as CSSProperties}>
              <div className="directory-title">
                <div>
                  <strong>{lineName(current.id, map)}</strong>
                  <small>
                    　{current.stops.length} 站{current.loop ? ' · 环线' : ''}
                  </small>
                  <p>
                    {type.name} · {type.desc}
                  </p>
                  <button onClick={() => highlight(current)}>
                    <MapIcon size={14} />
                    在棋盘看整线
                  </button>
                </div>
                <RouteSketch map={map} current={current} origin={point} />
              </div>
              <div className="directory-controls">
                {history.length > 0 && (
                  <button className="return-route" onClick={back}>
                    返回上条
                  </button>
                )}
                <button className="reverse-route" onClick={() => setReverse(!reverse)} aria-pressed={reverse}>
                  <ArrowDownUp size={14} />
                  反向
                </button>
                <button onClick={() => setSpecial(!special)} aria-pressed={special}>
                  只看重点站
                </button>
                <span title={point}>从 {point} 起</span>
              </div>
              <div className="directory-stops" ref={list}>
                {routeRows(current, point, reverse).map(({ station: n, hops, cost }, i) => {
                  const via = (net.lines.get(n) ?? []).filter(
                    (l) => l !== current && (n === point || n === origin || isBranchTransfer(current, l, n)),
                  )
                  const exit = exits.includes(n)
                  const stamp = stamps.includes(n)
                  const meeting = meetings.includes(n)
                  const chance = sites[available[n]]
                  if (
                    special &&
                    i !== 0 &&
                    i !== current.stops.length - 1 &&
                    !via.length &&
                    !exit &&
                    !stamp &&
                    !meeting &&
                    !chance &&
                    n !== point &&
                    n !== origin
                  )
                    return null
                  return (
                    <div className={'directory-stop' + (n === point ? ' route-anchor' : '')} key={n}>
                      <button
                        className="route-baseline"
                        title={'从' + n + '计算沿线费用'}
                        aria-label={'从' + n + '起算'}
                        aria-pressed={n === point}
                        onClick={() => setAnchor(n)}
                      >
                        {n === point ? <LocateFixed size={18} /> : <Crosshair size={14} />}
                      </button>
                      <div className="route-caption">
                        <button className="route-locate" aria-label={'定位' + n} onClick={() => jump(n)}>
                          <span>
                            {n}
                            {n === origin && <em>当前站</em>}
                            {exit && <em className="route-exit">撤离</em>}
                            {stamp && <em>验票</em>}
                            {meeting && <em style={{ color: '#62dcff' }}>联络</em>}
                            {chance && <em style={{ color: chance.color }}>{chance.name}</em>}
                          </span>
                          <small>{hops ? hops + ' 站 · ' + cost + ' 点' : '起点'}</small>
                          <ChevronRight size={13} />
                        </button>
                        {!!via.length && (
                          <div className="route-transfers">
                            {via.map((l) => {
                              const fee = changeFare(map, n, current.id, l.id, modifier)
                              return (
                                <button
                                  key={l.id}
                                  onClick={() => change(l, n)}
                                  title={n + '换乘' + lineName(l.id, map)}
                                  aria-label={n + '换乘' + lineName(l.id, map) + '，' + fee + ' 点'}
                                >
                                  <b style={{ color: l.color }}>{l.id}</b>
                                  {fee ? '+' + fee : '免费'}
                                </button>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
              <p className="directory-foot">
                点左侧图标设起点，点站名定位，点线号换线。{current.loop ? '环线沿所选方向计费。' : ''}
                费用不含阻挡、事件或个人效果。
              </p>
            </div>
          )}
        </div>
      </div>
    </Dialog>,
    document.body,
  )
}
