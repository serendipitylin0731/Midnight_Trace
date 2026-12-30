import { memo, useLayoutEffect, useRef, useState, type CSSProperties, type Ref } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  ChevronLeft,
  ChevronsRight,
  Dices,
  DoorOpen,
  MapPin,
  Orbit,
  Route,
  Timer,
  UsersRound,
  Waypoints,
  X,
  ScanLine,
  Compass,
} from 'lucide-react'
import type { BoardMap } from '../game/types'
import { boards, cityBoard, modes } from '../maps/catalog'
import atlas from '../maps/atlas.json'
import { markers, markerFor, mapTags, nation, detail, zones, zoneFor, type Zone } from '../maps/markers'
import { settingsFor } from './session'
import { DropTable, DropToggle } from './DropTable'
import { NetworkChart } from './NetworkChart'
import { asset } from './assets'
import { pad } from './shared'
import { cityScene } from './hub/cities'
import type { Passport } from './passport'
import './atlas.css'

const Geography = memo(function Geography({ zone }: { zone?: Zone }) {
  const z = zone?.zoom ?? 1
  const { w, h } = zone ? detail : nation
  const transform = zone
    ? 'translate(' + w / 2 + ' ' + h / 2 + ') scale(' + z + ') translate(' + -zone.x + ' ' + -zone.y + ')'
    : undefined
  return (
    <svg viewBox={'0 0 ' + w + ' ' + h} className="terrain-sheet" aria-hidden>
      <defs>
        <pattern id="survey" width="10" height="10" patternUnits="userSpaceOnUse">
          <path d="M5 1v8M1 5h8" stroke="#95d9eb" opacity=".22" strokeWidth=".55" />
        </pattern>
        <linearGradient id="terrain" x1=".18" x2=".76" y1="0" y2=".9">
          <stop stopColor="#30556e" />
          <stop offset=".57" stopColor="#18344d" />
          <stop offset="1" stopColor="#1b5260" />
        </linearGradient>
        <g id="china-shape" strokeLinejoin="round" fillRule="evenodd">
          {atlas.regions.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
        <radialGradient id="city-glow">
          <stop stopColor="#43e9dd" stopOpacity=".48" />
          <stop offset="1" stopColor="#49acff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g transform={transform}>
        <use
          href="#china-shape"
          fill="#072034"
          stroke="#397794"
          strokeWidth={1 / z}
          transform={'translate(0 ' + 6 / z + ')'}
        />
        <use href="#china-shape" fill="url(#terrain)" stroke="#87c7d6" strokeWidth={1.15 / z} />
        {!zone && (
          <>
            <use href="#china-shape" fill="url(#survey)" />
            <g stroke="#84c8de" strokeWidth="1.05">
              <path d={atlas.inset} fill="#1b435e" fillRule="evenodd" />
              <path d={atlas.maritime} fill="none" strokeWidth="1.65" />
            </g>
          </>
        )}
      </g>
      {zone && <rect width={w} height={h} fill="url(#survey)" />}
    </svg>
  )
})

type Pin = { id: string; x: number; y: number; u: number; v: number; color: string }
function Signals({
  pins,
  target,
  pick,
  regional,
}: {
  pins: Pin[]
  target: string
  pick: (id: string) => void
  regional: boolean
}) {
  const { w, h } = regional ? detail : nation
  return (
    <svg viewBox={'0 0 ' + w + ' ' + h} className="geo-signals" aria-hidden>
      {pins.map(({ id, x, y, u, v, color }) => {
        const on = id === target
        const tone = on ? '#ffda62' : color
        return (
          <g
            key={id}
            className={regional ? 'city-dot' : 'zone-dot'}
            data-active={on}
            onClick={() => pick(id)}
          >
            <circle cx={x} cy={y} r={regional ? 130 : 90} fill="url(#city-glow)" opacity={on ? 0.88 : 0.42} />
            <path d={'M' + x + ' ' + y + ' L' + u + ' ' + v} stroke={tone} strokeWidth={on ? 3 : 1.75} />
            <g transform={'translate(' + x + ' ' + y + ') scale(' + (regional ? 1.4 : 1) + ')'} stroke={tone}>
              {on && (
                <g className="pin-reticle">
                  <circle r="21" fill="none" className="signal-echo" />
                  <circle r="28" strokeWidth="1.8" fill="none" strokeDasharray="28 16" />
                  <circle r="35" strokeWidth="5" fill="none" strokeDasharray="3 52" />
                </g>
              )}
              <circle r="17" strokeWidth="2" fill="#042132" />
              <circle r="12" fill={tone} opacity=".25" strokeWidth="0" />
              <path d="M0 -8L8 0L0 8L-8 0Z" fill={tone} strokeWidth="1" />
            </g>
            <circle cx={x} cy={y} r={regional ? 35 : 26} fill="transparent" className="pin-touch" />
          </g>
        )
      })}
    </svg>
  )
}

const overviews = zones.map((z) => ({ ...z, color: '#68eedb' }))
const place = (u: number, v: number, size: typeof nation) => ({
  left: (u / size.w) * 100 + '%',
  top: (v / size.h) * 100 + '%',
})
const paint = (id: string) => asset(cityScene(id).file)

function Overview({ zone, record, enter }: { zone: Zone; record: Passport; enter: (z: Zone) => void }) {
  const seen = zone.maps.filter((m) => record.boards.includes(m.id)).length
  return (
    <>
      <section className="zone-brief">
        <img className="chart-paint" src={paint(zone.maps[0].id)} alt="" draggable={false} />
        <div className="sector-copy">
          <span className="series-code">SECTOR {pad(zone.number)}</span>
          <h2>{zone.title}</h2>
          <p>{zone.story}</p>
          <div className="exploration">
            <span>探索进度</span>
            <b>{seen}</b> / {zone.maps.length}
          </div>
          <div className="sector-progress" aria-hidden>
            {zone.maps.map((m, i) => (
              <i key={m.id} data-lit={i < seen} />
            ))}
          </div>
          <button className="signal-btn enter-zone" onClick={() => enter(zone)}>
            进入战区 <ChevronsRight />
          </button>
        </div>
      </section>
      <div className="geo-chart" aria-label="全国战区分布">
        <Geography />
        <Signals
          pins={overviews}
          target={zone.id}
          regional={false}
          pick={(id) => enter(zones.find((z) => z.id === id)!)}
        />
        {zones.map((z) => (
          <button
            key={z.id}
            data-zone={z.id}
            aria-label={z.title + ' · ' + z.maps.length + ' 张地图'}
            onClick={() => enter(z)}
            className="zone-label"
            style={place(z.u, z.v, nation)}
            aria-pressed={zone === z}
          >
            <b>{z.title}</b>
            <i>{z.maps.length}</i>
          </button>
        ))}
      </div>
    </>
  )
}

function Region({
  zone,
  id,
  current,
  select,
  switchZone,
}: {
  zone: Zone
  id: string
  current: string
  select: (id: string) => void
  switchZone: (zone: Zone) => void
}) {
  function shift(by: number) {
    switchZone(zones[(zone.number - 1 + by + zones.length) % zones.length])
  }
  const dots = zone.maps.map((m) => ({ ...m, x: m.px, y: m.py }))
  return (
    <section className="zone-window" aria-label={zone.title + '地图'}>
      <div className="zone-heading">
        <button aria-label="上一战区" onClick={() => shift(-1)}>
          <ChevronLeft />
        </button>
        <div>
          <span className="series-code">SECTOR {pad(zone.number)}</span>
          <h2>{zone.title}</h2>
          <span className="map-count">{zone.maps.length} 张地图</span>
        </div>
        <button aria-label="下一战区" onClick={() => shift(1)}>
          <ChevronRight />
        </button>
      </div>
      <div className="regional-frame">
        <div className="geo-chart" key={zone.id}>
          <Geography zone={zone} />
          <Signals pins={dots} target={id} regional pick={select} />
          {zone.maps.map((m) => (
            <button
              key={m.id}
              data-map={m.id}
              aria-label={m.board.title}
              aria-pressed={m.id === id}
              data-current={current === m.id}
              className="map-label"
              onClick={() => select(m.id)}
              style={{ ...place(m.u, m.v, detail), '--map-key': m.color } as CSSProperties}
            >
              <strong>{m.board.title}</strong>
              <span>
                {Object.keys(m.board.stations).length}站 · {m.board.settings.rounds}轮
              </span>
              {current === m.id && <Check strokeWidth={3} />}
            </button>
          ))}
        </div>
      </div>
      <div className="zone-strip" role="group" aria-label="切换战区">
        {zones.map((z) => (
          <button
            key={z.id}
            data-switch-zone={z.id}
            aria-label={z.title}
            aria-pressed={z === zone}
            onClick={() => switchZone(z)}
          >
            {z.title.slice(0, 2)}
          </button>
        ))}
      </div>
    </section>
  )
}

function MapBrief({
  map,
  screen,
  record,
  confirm,
}: {
  map: BoardMap
  screen: Ref<HTMLCanvasElement>
  record: Passport
  confirm: (id: string) => void
}) {
  const s = settingsFor(map)
  const [drops, showDrops] = useState(false)
  const visited = record.boards.includes(map.id)
  const won = ['runner', 'hunter'].filter((side) => record.wins.includes(map.id + ':' + side))
  return (
    <article
      className="map-brief city-network"
      style={{ '--map-key': markerFor(map).color } as CSSProperties}
    >
      <header className="map-info" aria-live="polite">
        <canvas className="chart-paint station-feed" ref={screen} width={960} height={540} aria-hidden />
        <div className="region-series">
          <span className="series-code">MAP {pad(boards.findIndex((b) => b.id === map.id) + 1)}</span>
          <span className="map-achievement">
            <MapPin />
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
        <div className="map-title-strip">
          <h2>{map.title}</h2>
          <div className="region-tags">
            {mapTags(map).map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
        </div>
        <p>{modes[map.mode!].desc}</p>
      </header>
      {drops ? (
        <DropTable map={map} />
      ) : (
        <>
          <NetworkChart key={map.id} map={map} miniature />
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
              <Timer /> {s.rounds} 轮
            </span>
            <span>
              <DoorOpen /> 随机 {s.gates} 个出口
            </span>
            <span title="夜渡盟 / 巡轨署骰子上限">
              <Dices /> 骰面 {s.runnerDie} / {s.hunterDie} 点
            </span>
          </div>
        </>
      )}
      <div className="board-confirm-row">
        <DropToggle open={drops} toggle={() => showDrops(!drops)} />
        <button className="signal-btn map-confirm" onClick={() => confirm(map.id)}>
          确认地图 <ChevronRight strokeWidth={3} />
        </button>
      </div>
    </article>
  )
}

export function MapDrawer({
  current,
  id,
  select,
  screen,
  record,
  confirm,
  close,
}: {
  current: string
  id: string
  select: (id: string) => void
  screen: Ref<HTMLCanvasElement>
  record: Passport
  confirm: (id: string) => void
  close: () => void
}) {
  const [zone, setZone] = useState(() => zoneFor(current))
  const [regional, zoom] = useState(false)
  const panel = useRef<HTMLElement>(null)
  const dismiss = useRef(close)
  dismiss.current = close
  useLayoutEffect(() => {
    const last = document.activeElement as HTMLElement | null
    const root = panel.current!
    const keys = (e: KeyboardEvent) => {
      if (root.closest('[inert]')) return
      if (e.repeat && (e.key === 'Escape' || e.key === 'Enter')) {
        e.preventDefault()
        e.stopImmediatePropagation()
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        const drops = root.querySelector<HTMLButtonElement>('.drop-toggle[aria-pressed=true]')
        if (drops) {
          drops.click()
          drops.focus({ preventScroll: true })
        } else if (root.dataset.zoom === 'true') zoom(false)
        else dismiss.current()
        return
      }
      if (e.altKey || (e.shiftKey && e.key !== 'Tab') || e.ctrlKey || e.metaKey) return
      const item = document.activeElement as HTMLButtonElement
      // Let keyboard users reach confirmation without tabbing through every route.
      if (e.key === 'Enter' && item.dataset.map && item.matches('.map-label')) {
        e.preventDefault()
        e.stopImmediatePropagation()
        select(item.dataset.map)
        root.querySelector<HTMLButtonElement>('.map-confirm')?.focus({ preventScroll: true })
        return
      }
      if (item.matches('.map-label,.zone-label,.zone-strip button')) {
        const step = ({ ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 } as Record<string, number>)[
          e.key
        ]
        if (step) {
          const options = Array.from(item.parentElement!.querySelectorAll('button'))
          const next = options[(options.indexOf(item) + step + options.length) % options.length]
          e.preventDefault()
          e.stopImmediatePropagation()
          next.focus({ preventScroll: true })
          if (next.dataset.map) next.click()
          return
        }
      }
      if (e.key !== 'Tab') return
      const list = Array.from(root.querySelectorAll<HTMLButtonElement>('button:enabled')).filter(
        (b) => !b.closest('[inert]') && b.getClientRects().length > 0,
      )
      if (!list.length) return
      if (!list.includes(item) || (e.shiftKey ? item === list[0] : item === list.at(-1))) {
        e.preventDefault()
        list[e.shiftKey ? list.length - 1 : 0].focus()
      }
    }
    window.addEventListener('keydown', keys, true)
    return () => {
      window.removeEventListener('keydown', keys, true)
      last?.focus({ preventScroll: true })
    }
  }, [select])
  useLayoutEffect(() => {
    const key = regional ? '[data-map][aria-pressed=true]' : '[data-zone][aria-pressed=true]'
    panel.current?.querySelector<HTMLButtonElement>(key)?.focus({ preventScroll: true })
  }, [regional])
  function enter(next: Zone) {
    if (!next.maps.some((m) => m.id === id))
      select(next.maps.find((m) => m.id === current)?.id ?? next.maps[0].id)
    setZone(next)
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
        data-zoom={regional}
        ref={panel}
      >
        <header className="atlas-bar">
          {regional ? (
            <button className="atlas-back" onClick={() => zoom(false)} aria-label="返回全国地图">
              <ArrowLeft /> 全国战区
            </button>
          ) : (
            <h2>
              <Orbit />
              选择战区 <small>RAIL ATLAS</small>
            </h2>
          )}
          {regional ? (
            <span className="sector-instruction">
              <ScanLine /> 选择地图，查看线路与规则
            </span>
          ) : (
            <span className="sector-instruction">
              <Compass /> {zones.length} 个战区 · {markers.length} 张地图
            </span>
          )}
          <span className="chart-index">
            已探索 <strong>{boards.filter((m) => record.boards.includes(m.id)).length}</strong> /{' '}
            {markers.length}
          </span>
          <button aria-label="关闭选图" onClick={close}>
            <X />
          </button>
        </header>
        <div className="survey-stage">
          {regional ? (
            <>
              <Region zone={zone} id={id} current={current} select={select} switchZone={enter} />
              <MapBrief map={cityBoard(id)} record={record} confirm={confirm} screen={screen} />
            </>
          ) : (
            <Overview zone={zone} record={record} enter={enter} />
          )}
          <div className="geo-credit">地理数据 © GeoJSON.CN</div>
        </div>
      </aside>
    </div>
  )
}
