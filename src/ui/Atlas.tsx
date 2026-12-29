import { memo, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  Dices,
  DoorOpen,
  MapPin,
  Orbit,
  Route,
  ScanLine,
  Timer,
  UsersRound,
  Waypoints,
  X,
} from 'lucide-react'
import type { BoardMap } from '../game/types'
import { boards, cityBoard, modes } from '../maps/catalog'
import atlas from '../maps/atlas.json'
import { markers, markerFor, mapTags } from '../maps/markers'
import { settingsFor } from './session'
import { NetworkChart } from './NetworkChart'
import { asset } from './assets'
import { pad } from './shared'
import { cityScene } from './hub/cities'
import type { Passport } from './passport'
import './atlas.css'

const Geography = memo(function Geography() {
  return (
    <g aria-hidden>
      <defs>
        <pattern id="survey" width="8" height="8" patternUnits="userSpaceOnUse">
          <path d="M4 1v6M1 4h6" stroke="#95d9eb" opacity=".24" strokeWidth=".45" />
        </pattern>
        <linearGradient id="terrain" x1=".24" x2=".77" y1="0" y2="1">
          <stop stopColor="#2a526d" />
          <stop offset=".56" stopColor="#163452" />
          <stop offset="1" stopColor="#1c455d" />
        </linearGradient>
        <g id="china-shape" strokeLinejoin="round" fillRule="evenodd">
          {atlas.regions.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
        <radialGradient id="city-glow">
          <stop stopColor="#68eaff" stopOpacity=".62" />
          <stop offset="1" stopColor="#4891ff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <use
        href="#china-shape"
        fill="#082d4b"
        stroke="#5ba9c4"
        strokeWidth=".9"
        transform="translate(0 9)"
        opacity=".66"
      />
      <use href="#china-shape" fill="url(#terrain)" stroke="#77bed0" strokeWidth="1.1" />
      <use href="#china-shape" fill="url(#survey)" />
      <g stroke="#84c8de" strokeWidth="1.05">
        <path d={atlas.inset} fill="#1b435e" fillRule="evenodd" />
        <path d={atlas.maritime} fill="none" strokeWidth="1.65" />
      </g>
      {markers.map(({ x, y, id }) => (
        <circle key={id} cx={x} cy={y} r="36" fill="url(#city-glow)" opacity=".48" />
      ))}
    </g>
  )
})
function Tags({ map }: { map: BoardMap }) {
  return (
    <div className="region-tags">
      {mapTags(map).map((t) => (
        <span key={t}>{t}</span>
      ))}
    </div>
  )
}

interface SurveyProps {
  current: string
  map: BoardMap
  record: Passport
  inspect: (id: string) => void
  select: (id: string) => void
}
// On the delta, several small touch circles intersect. Resolve taps in the
// original chart coordinates, including when the phone viewport is rotated.
function nearestDot(e: MouseEvent<SVGGElement>, fallback: string) {
  const matrix = e.currentTarget.ownerSVGElement?.getScreenCTM()
  if (!matrix) return fallback
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
  let nearest = fallback,
    dist = Infinity
  for (const { id, x, y } of markers) {
    const d = (pt.x - x) ** 2 + (pt.y - y) ** 2
    if (d < dist) {
      dist = d
      nearest = id
    }
  }
  return nearest
}
function Survey({ current, map, record, inspect, select }: SurveyProps) {
  const { x, y, color } = markerFor(map)
  return (
    <div className="survey-stage">
      <div className="compass-rose" aria-hidden>
        <b>N</b>
        <i />
      </div>
      <div
        className="geo-chart"
        style={{ '--aim-x': (x / 1220) * 100 + '%', '--aim-y': (y / 740) * 100 + '%' } as CSSProperties}
      >
        <svg viewBox="0 0 1220 740" aria-label="中国城市分布图" role="img">
          <Geography />
          {markers.map((m) => (
            <path
              key={m.id}
              className={'geo-wire' + (m.id === map.id ? ' pointed' : '')}
              fill="none"
              stroke={m.id === map.id ? '#fff19d' : m.color}
              d={m.d}
            />
          ))}
          <g className="geo-locator" transform={'translate(' + x + ' ' + y + ')'}>
            <circle r="24" stroke="#ffd567" fill="none" strokeDasharray="10 6" strokeWidth="2" />
            <circle r="14" stroke="#ffec8d" fill="#ffdd3d33" strokeWidth="1.4" />
          </g>
          {markers.map((m) => (
            <g
              key={m.id}
              transform={'translate(' + m.x + ' ' + m.y + ')'}
              className="city-dot"
              onMouseMove={(e) => inspect(nearestDot(e, m.id))}
              onClick={(e) => select(nearestDot(e, m.id))}
            >
              <title>{m.board.title}</title>
              <circle r="13" fill="transparent" />
              <circle
                r={m.id === map.id ? 6.4 : 4.6}
                fill={m.id === map.id ? '#ffdc54' : m.color}
                stroke="#05142b"
                strokeWidth="2"
              />
            </g>
          ))}
        </svg>
        {markers.map((m) => (
          <button
            key={m.id}
            data-map={m.id}
            aria-label={m.board.title}
            data-current={current === m.id}
            aria-pressed={m.id === map.id}
            className="map-label"
            onClick={() => select(m.id)}
            onFocus={() => inspect(m.id)}
            onMouseEnter={() => inspect(m.id)}
            style={
              {
                left: (m.u / 1220) * 100 + '%',
                top: (m.v / 740) * 100 + '%',
                '--map-key': m.color,
              } as CSSProperties
            }
          >
            {current === m.id ? <Check strokeWidth={3} /> : <i />}
            {m.board.title}
          </button>
        ))}
      </div>
      <button
        className="region-preview"
        onClick={() => select(map.id)}
        style={{ '--map-key': color } as CSSProperties}
        aria-label={'查看' + map.title + '路网'}
      >
        <img key={map.id} src={asset(cityScene(map.id).file)} alt="" />
        <span>
          <b>{map.title}</b>
          <ArrowUpRight />
        </span>
        <Tags map={map} />
        <small>
          {map.lines.length} 线　{Object.keys(map.stations).length} 站　{map.settings.rounds} 轮
        </small>
      </button>
      <div className="geo-credit">地理数据 © GeoJSON.CN</div>
      <span className="chart-index">
        已探索 <strong>{boards.filter((m) => record.boards.includes(m.id)).length}</strong> / {markers.length}
      </span>
    </div>
  )
}

function MapBrief({
  map,
  record,
  confirm,
}: {
  map: BoardMap
  record: Passport
  confirm: (id: string) => void
}) {
  const s = settingsFor(map)
  const visited = record.boards.includes(map.id)
  const won = ['runner', 'hunter'].filter((side) => record.wins.includes(map.id + ':' + side))
  return (
    <article className="map-brief">
      <img className="chart-paint" src={asset(cityScene(map.id).file)} alt="" draggable={false} />
      <div className="region-series">
        <MapPin /> 地图 {pad(boards.findIndex((b) => b.id === map.id) + 1)}{' '}
        <span>
          {!visited
            ? '未探索'
            : won.length === 2
              ? '双阵营已胜'
              : won.length
                ? won[0] === 'runner'
                  ? '夜渡盟已胜'
                  : '巡轨署已胜'
                : '已探索'}
        </span>
      </div>
      <div className="map-info">
        <h2>{map.title}</h2>
        <Tags map={map} />
        <p>{modes[map.mode!].desc}</p>
        <div className="map-meta">
          <span>
            <Route /> {map.lines.length} 条线路
          </span>
          <span>
            <Waypoints /> {Object.keys(map.stations).length} 座车站
          </span>
          <span>
            <UsersRound /> 夜渡 {s.runners} · 巡轨 {s.hunters}
          </span>
          <span>
            <Dices /> {s.runnerDie} / {s.hunterDie} 点
          </span>
          <span>
            <Timer /> {s.rounds} 轮
          </span>
          <span>
            <DoorOpen /> 随机 {s.gates} 个出口
          </span>
        </div>
        <button className="signal-btn map-confirm" onClick={() => confirm(map.id)}>
          确认地图 <ChevronRight strokeWidth={3} />
        </button>
      </div>
    </article>
  )
}

export function MapDrawer({
  current,
  record,
  confirm,
  close,
}: {
  current: string
  record: Passport
  confirm: (id: string) => void
  close: () => void
}) {
  const [id, inspect] = useState(current)
  const [detail, zoom] = useState(false)
  const map = cityBoard(id)
  const panel = useRef<HTMLElement>(null)
  const mode = useRef(detail)
  const dismiss = useRef(close)
  mode.current = detail
  dismiss.current = close
  useLayoutEffect(() => {
    const last = document.activeElement as HTMLElement | null
    const root = panel.current!
    const keys = (e: KeyboardEvent) => {
      if (root.closest('[inert]')) return
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        if (mode.current) zoom(false)
        else dismiss.current()
      }
      if (e.key !== 'Tab') return
      const list = Array.from(root.querySelectorAll<HTMLButtonElement>('button:enabled')).filter(
        (b) => !b.closest('[inert]') && b.getClientRects().length > 0,
      )
      if (!list.length) return
      const focused = document.activeElement as HTMLButtonElement
      if (!list.includes(focused) || (e.shiftKey ? focused === list[0] : focused === list.at(-1))) {
        e.preventDefault()
        list[e.shiftKey ? list.length - 1 : 0].focus()
      }
    }
    window.addEventListener('keydown', keys, true)
    return () => {
      window.removeEventListener('keydown', keys, true)
      last?.focus({ preventScroll: true })
    }
  }, [])
  useLayoutEffect(() => {
    const key = detail ? '.atlas-back' : '[data-map][aria-pressed=true]'
    panel.current?.querySelector<HTMLButtonElement>(key)?.focus({ preventScroll: true })
  }, [detail])
  function select(next: string) {
    inspect(next)
    zoom(true)
  }
  return (
    <div
      className="map-shade"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <aside
        className="map-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="选择地图"
        data-zoom={detail}
        ref={panel}
      >
        <div className="atlas-base" inert={detail}>
          <header className="atlas-bar">
            <h2>
              <Orbit />
              选择地图 <small>RAIL ATLAS</small>
            </h2>
            <span className="selected-map">
              当前 <b>{cityBoard(current).title}</b>
            </span>
            <button aria-label="关闭选图" onClick={close}>
              <X />
            </button>
          </header>
          <Survey map={map} record={record} current={current} inspect={inspect} select={select} />
        </div>
        {detail && (
          <div className="city-spread" style={{ '--map-key': markerFor(map).color } as CSSProperties}>
            <MapBrief map={map} record={record} confirm={confirm} />
            <section className="city-network">
              <header className="atlas-bar">
                <button className="atlas-back" onClick={() => zoom(false)} aria-label="返回全国地图">
                  <ArrowLeft />
                  全国
                </button>
                <h2>
                  <ScanLine />
                  {map.title}
                  <small>线路全景</small>
                </h2>
                <button aria-label="关闭选图" onClick={close}>
                  <X />
                </button>
              </header>
              <NetworkChart key={map.id} map={map} miniature />
            </section>
          </div>
        )}
      </aside>
    </div>
  )
}
