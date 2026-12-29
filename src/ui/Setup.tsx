import { teamOptions, runnerCounts, hunterCounts, matchup, resizeTeams } from '../teamSizes'
import './setup.css'
import './launch.css'
import {
  ArrowLeft,
  Check,
  Bot,
  UserRound,
  RotateCcw,
  ArrowRight,
  MapPin,
  Radio,
  Dices,
  UsersRound,
  Waypoints,
} from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { fitHumans, pool, type Roster } from '../game/availability'
import { FactionMark } from './Look'
import { teamName, teamColor } from './shared'
import { newSeed, save, seats, settingsFor, type Session, type Preparation } from './session'
import { boards, entry, cityBoard, modes, scaleOf, lineName } from '../maps/catalog'
import type { BoardMap, Settings } from '../game/types'
import { trackPath } from './layout'
import { asset } from './assets'
import { cityScene } from './hub/cities'
import { PreviewCommission } from './Commissions'
import type { Contract } from './contracts'

export function MiniMap({ map }: { map: BoardMap }) {
  return (
    <svg className="mini-map" viewBox="0 0 1000 740" aria-hidden="true">
      {map.lines.map((l) => (
        <path
          key={l.id}
          d={trackPath(
            l.stops.map((n) => ({ x: map.stations[n][0], y: map.stations[n][1] })),
            l.loop,
          )}
          fill="none"
          strokeWidth="14"
          stroke={l.color}
        />
      ))}
    </svg>
  )
}

function NetworkChart({ map }: { map: BoardMap }) {
  const [focus, select] = useState<string>()
  const xy = Object.values(map.stations)
  const x = xy.map((p) => p[0]),
    y = xy.map((p) => p[1])
  const left = Math.min(...x),
    top = Math.min(...y)
  const bounds = [left - 24, top - 24, Math.max(...x) - left + 48, Math.max(...y) - top + 48].join(' ')
  return (
    <div className="network-display">
      <svg viewBox={bounds} role="img" aria-label={map.title + ' · ' + map.lines.length + ' 条线路'}>
        {map.lines.map((l) => {
          const chosen = focus === l.id
          const points = l.stops.map((n) => ({ x: map.stations[n][0], y: map.stations[n][1] }))
          return (
            <g key={l.id} opacity={!focus || chosen ? 1 : 0.14}>
              <path
                fill="none"
                stroke={l.color}
                strokeWidth={chosen ? 8 : 5}
                strokeLinecap="round"
                d={trackPath(points, l.loop)}
              />
              {points.map(({ x, y }, i) => (
                <circle
                  key={i}
                  cx={x}
                  cy={y}
                  r={chosen ? 6 : i === 0 || i === points.length - 1 ? 5 : 2.6}
                  fill={chosen || !i || i === points.length - 1 ? '#edfaff' : '#081624'}
                  stroke={l.color}
                  strokeWidth="1.6"
                />
              ))}
            </g>
          )
        })}
      </svg>
      <div className="line-legend" aria-label="线路索引">
        {map.lines.map((l) => (
          <button
            key={l.id}
            aria-pressed={l.id === focus}
            onClick={() => select(focus === l.id ? undefined : l.id)}
            title={l.stops[0] + ' — ' + l.stops.at(-1)}
          >
            <i style={{ background: l.color }} />
            {lineName(l.id, map)}
          </button>
        ))}
      </div>
    </div>
  )
}

export function MapDrawer({
  current,
  confirm,
  close,
}: {
  current: string
  confirm: (id: string) => void
  close: () => void
}) {
  const [id, select] = useState(current)
  const map = cityBoard(id)
  const panel = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const root = panel.current!
    const last = document.activeElement as HTMLElement | null
    const target = root.querySelector<HTMLButtonElement>('.map-list [aria-pressed=true]')!
    target.focus({ preventScroll: true })
    target.scrollIntoView({ block: 'nearest' })
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
        return
      }
      if (e.key !== 'Tab') return
      const list = root.querySelectorAll('button')
      if (e.shiftKey && document.activeElement === list[0]) {
        e.preventDefault()
        list[list.length - 1].focus()
      } else if (!e.shiftKey && document.activeElement === list[list.length - 1]) {
        e.preventDefault()
        list[0].focus()
      }
    }
    window.addEventListener('keydown', keys)
    return () => {
      window.removeEventListener('keydown', keys)
      last?.focus({ preventScroll: true })
    }
  }, [])
  return (
    <div
      className="map-shade"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <aside className="map-drawer" ref={panel} aria-label="选择地图" role="dialog" aria-modal="true">
        <header>
          <h2>
            <MapPin />
            {map.title}
          </h2>
          <span>
            {scaleOf(map)} · {modes[map.mode!].name}
          </span>
        </header>
        <NetworkChart key={id} map={map} />
        <div className="map-meta">
          <span>
            {map.lines.length} 线 · {Object.keys(map.stations).length} 站
          </span>
          <span>
            夜渡 {map.settings.runners} · 巡轨 {map.settings.hunters}
          </span>
          <span>{map.settings.rounds} 轮</span>
        </div>
        <div className="map-list">
          {boards.map(({ id: key, board: m }) => (
            <button key={key} data-map={key} aria-pressed={id === key} onClick={() => select(key)}>
              <img src={asset(cityScene(key).file)} alt="" loading="lazy" />
              <b>{m.title}</b>
              <small>{scaleOf(m)}</small>
              {id === key && <Check />}
            </button>
          ))}
        </div>
        <button className="signal-btn map-confirm" onClick={() => confirm(id)}>
          确认
          <Check size={19} />
        </button>
      </aside>
    </div>
  )
}
export function Setup({
  owned,
  session,
  initialCity,
  initialSide,
  go,
  close,
  request,
  tickets,
}: {
  owned: Roster
  session: Session
  initialCity?: string
  initialSide?: 'hunter' | 'runner'
  go: (game: Preparation) => void
  close: () => void
  request?: Contract
  tickets: string[]
}) {
  const back = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    back.current?.focus({ preventScroll: true })
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.repeat) return
      e.preventDefault()
      e.stopPropagation()
      back.current?.click()
    }
    window.addEventListener('keydown', escape, true)
    return () => window.removeEventListener('keydown', escape, true)
  }, [])
  const initial = request ? cityBoard(request.city) : initialCity ? cityBoard(initialCity) : session.s.map
  const [seed, setSeed] = useState('')
  const ok = seed === '' || (/^\d{1,10}$/.test(seed) && Number(seed) < 4294967296)
  const map = initial
  const mode = map.mode!
  const key = entry(map).id
  const [draft, setDraft] = useState<Record<string, Settings>>(() =>
    Object.fromEntries(boards.map((e) => [e.id, settingsFor(e.board)])),
  )
  const settings = draft[key],
    list = seats(settings)
  const ratio = matchup(map, settings)
  const suggestion = ratio.suggested
  const combinations = teamOptions(map)
  const [humans, setHumans] = useState(() => {
    const preferred = request?.side ?? initialSide
    if (preferred) return [preferred + '1']
    return ['runner1']
  })
  const [touched, setTouched] = useState<string[]>([])
  const valid = fitHumans(settings, humans, owned)
  const shared = fitHumans(
    settings,
    list.map((p) => p.id),
    owned,
  )
  const allLocal = valid.length > 1 && valid.length === shared.length
  function adjust(next: Settings) {
    if (allLocal)
      setHumans(
        fitHumans(
          next,
          seats(next).map((p) => p.id),
          owned,
        ),
      )
    else if (valid.length && !seats(next).some((p) => humans.includes(p.id)))
      setHumans([valid[0].startsWith('runner') ? 'runner1' : 'hunter1'])
  }
  function change(patch: Partial<Pick<Settings, 'runners' | 'hunters'>>) {
    const next = resizeTeams(map, settings, patch)
    adjust(next)
    setDraft({ ...draft, [key]: next })
    if (!touched.includes(key)) setTouched([...touched, key])
  }
  function create() {
    if (!ok) return
    for (const id of touched)
      save('settings:' + id, { runners: draft[id].runners, hunters: draft[id].hunters })
    go({ map, settings, humans: valid, seed: seed === '' ? newSeed() : Number(seed) })
  }

  return (
    <main className="launch-page" aria-label="新对局">
      <img className="launch-sky" src={asset(cityScene(key).file)} alt="" />
      <header>
        <button ref={back} className="metal-btn launch-return" onClick={close}>
          <ArrowLeft size={18} />
          返回
        </button>
        <h1>新对局</h1>
        <small>MATCH SETUP</small>
        <span className="crew-summary">
          {valid.length ? valid.length + ' 名玩家' : '观战'}　/　{list.length - valid.length} 名电脑
        </span>
      </header>
      <div className="match-config">
        <section className="network-pane">
          <h2>
            <MapPin size={20} />
            {map.title}
            <span>
              {scaleOf(map)} · {modes[mode].name}
            </span>
          </h2>
          <NetworkChart map={map} />
          <div className="launch-figures">
            <span>
              <Waypoints />
              {Object.keys(map.stations).length} 站
            </span>
            <span>
              <Dices />
              {settings.runnerDie} / {settings.hunterDie} 点
            </span>
            <span>
              <Radio />
              {settings.rounds} 轮
            </span>
          </div>
          <p>{modes[mode].desc}</p>
        </section>
        <section className="setup crew-config">
          <div className="row setup-heading">
            <h3>
              {map.title} · {modes[mode].name}
            </h3>
            <div className="segments">
              {(['runner', 'hunter', 'local', 'watch'] as const).map((mode, i) => (
                <button
                  key={mode}
                  className={
                    (i < 2 && valid.length === 1 && valid[0].startsWith(mode)) ||
                    (i === 2 && allLocal) ||
                    (i === 3 && valid.length === 0)
                      ? 'on'
                      : ''
                  }
                  onClick={() => setHumans(i === 3 ? [] : i === 2 ? shared : [mode + '1'])}
                >
                  {['夜渡盟', '巡轨署', '同屏轮流', '全 AI'][i]}
                </button>
              ))}
            </div>
          </div>
          <div className="team-counts">
            <div className="count-tools">
              <div role="group" aria-label="夜渡盟人数">
                <span>夜渡盟</span>
                {runnerCounts.map((n) => (
                  <button
                    key={n}
                    aria-label={n + ' 名夜渡盟特员'}
                    aria-pressed={settings.runners === n}
                    disabled={!combinations.some((c) => c.runners === n)}
                    onClick={() => change({ runners: n })}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <div role="group" aria-label="巡轨署人数">
                <span>巡轨署</span>
                {hunterCounts.map((n) => (
                  <button
                    key={n}
                    aria-label={n + ' 名巡轨署特员'}
                    aria-pressed={settings.hunters === n}
                    disabled={!ratio.choices.includes(n)}
                    onClick={() => change({ hunters: n })}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <div className="count-advice" aria-live="polite">
              <strong>
                夜渡 {settings.runners} · 巡轨 {settings.hunters}
              </strong>
              <span>
                撤离 {ratio.win} 人获胜{ratio.draw ? '，' + ratio.draw + ' 人平局' : ''}
              </span>
              <span>{settings.gates} 个出口</span>
              <span>
                {combinations.length === 1
                  ? '本图固定人数'
                  : '建议配 ' +
                    (ratio.min === ratio.max ? ratio.min : ratio.min + '–' + ratio.max) +
                    ' 名巡轨署特员'}
              </span>
            </div>
            {ratio.challenge && (
              <div className="count-warning" role="status">
                <span>挑战组合 · 巡轨署有更多人手封路，扫描次数仍由全队共享。</span>
                <button className="link-btn" onClick={() => change({ hunters: suggestion })}>
                  调整至 {suggestion} 人
                </button>
              </div>
            )}
          </div>
          {combinations.length > 1 && (
            <div className="crew-restore">
              <span>
                {map.title}推荐 夜渡 {map.settings.runners} · 巡轨 {map.settings.hunters} · 本城有{' '}
                {combinations.length} 种人数搭配
              </span>
              <button
                className="link-btn"
                onClick={() => change({ runners: map.settings.runners, hunters: map.settings.hunters })}
              >
                <RotateCcw size={13} />
                推荐人数
              </button>
            </div>
          )}
          <p className="note">真人席位上限为本阵营已拥有的特员数。点席位切换，空位由电脑补齐。</p>
          <div className="public-seats">
            {(['runner', 'hunter'] as const).map((side) => (
              <section key={side}>
                <h4 style={{ color: teamColor[side] }}>
                  <FactionMark side={side} /> {teamName[side]} · {side === 'runner' ? '中心撤离' : '外围拦截'}{' '}
                  · 已有 {pool(side, owned).length} 人
                </h4>
                {list
                  .filter((p) => p.side === side)
                  .map((p) => {
                    const manual = valid.includes(p.id)
                    return (
                      <button
                        key={p.id}
                        aria-pressed={manual}
                        disabled={
                          !manual &&
                          valid.filter((id) => id.startsWith(side)).length >= pool(side, owned).length
                        }
                        onClick={() => setHumans(manual ? valid.filter((n) => n !== p.id) : [...valid, p.id])}
                      >
                        <span>
                          {teamName[side]} {p.index + 1}
                        </span>
                        <b>
                          {manual ? <UserRound size={15} /> : <Bot size={16} />}
                          {manual ? '玩家' : '电脑'}
                        </b>
                      </button>
                    )
                  })}
              </section>
            ))}
          </div>

          <PreviewCommission map={map} humans={valid} tickets={tickets} request={request} />
          <details className="seed-setting">
            <summary>指定开局种子</summary>
            <input
              placeholder="默认随机"
              inputMode="numeric"
              value={seed}
              aria-label="开局种子"
              onChange={(e) => setSeed(e.target.value)}
            />
            <span>{ok ? '仅复现公共站点和可选区域' : '请输入 0 到 4294967295 的整数'}</span>
          </details>
        </section>
      </div>
      <footer>
        <span>
          <UsersRound size={18} />
          {valid.length ? '席位确认后，双方分别部署' : '观战不发放结算奖励'}
        </span>
        <button className="signal-btn" onClick={create} disabled={!ok}>
          {valid.length ? '进入盲选' : '开始观战'}
          <ArrowRight size={20} />
        </button>
      </footer>
    </main>
  )
}
