import { sizePresets, runnerCounts, hunterCounts, matchup, resizeTeams } from '../teamSizes'
import { Archive, type ArchiveControls } from './Archive'
import { deploymentZone } from '../game/setup'
import './setup.css'
import {
  Shuffle,
  Map as MapIcon,
  UsersRound,
  CalendarClock,
  Dices,
  ArrowLeftRight,
  TicketCheck,
  Orbit,
  History,
  MoonStar,
  Route,
} from 'lucide-react'
import { useState } from 'react'
import { ChevronRight, Bot, UserRound, SlidersHorizontal, RotateCcw, ArrowRight } from 'lucide-react'
import { Dialog, teamName, teamColor } from './shared'
import { newSeed, save, seats, settingsFor, type Session, type Preparation } from './session'
import { boards, entry, cityBoard, modes, modeIds, type Mode } from '../maps/catalog'
import type { BoardMap, Settings } from '../game/types'
import { trackPath } from './layout'

import { knobs } from './saves'
import { PreviewCommission } from './Commissions'
import type { Contract } from './contracts'

function MiniMap({ map }: { map: BoardMap }) {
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

const tabs = [
  ['地图与赛制', MapIcon],
  ['人数与席位', UsersRound],
  ['对局参数', SlidersHorizontal],
] as const
const modeIcons = { full: Route, express: ArrowLeftRight, night: MoonStar, relay: TicketCheck, orbit: Orbit }
function today() {
  const d = new Date()
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()
}

export function Setup({
  session,
  history,
  go,
  close,
  request,
  tickets,
}: {
  session: Session
  history: ArchiveControls
  go: (game: Preparation) => void
  close: () => void
  request?: Contract
  tickets: string[]
}) {
  const initial = request ? cityBoard(request.city, request.mode ?? 'full') : session.s.map
  const [city, setCity] = useState(initial.name)
  const [mode, setMode] = useState<Mode>(initial.mode ?? 'full')
  const [tab, setTab] = useState(0)
  const [seed, setSeed] = useState('')
  const ok = seed === '' || (/^\d{1,10}$/.test(seed) && Number(seed) < 4294967296)
  const maps = boards.filter((e) => e.mode === mode).map((e) => e.board)
  const map = maps.find((m) => m.name === city)!
  const key = entry(map).id
  const [draft, setDraft] = useState<Record<string, Settings>>(() =>
    Object.fromEntries(boards.map((e) => [e.id, settingsFor(e.board)])),
  )
  const settings = draft[key],
    list = seats(settings)
  const zone = deploymentZone(map, settings)
  const ratio=matchup(settings)
  const suggestion=settings.runners===2?3:settings.runners===4?6:map.settings.hunters
  const [humans, setHumans] = useState(request ? [request.side + '1'] : session.humans)
  const [browsing, browse] = useState(false)
  const [touched, setTouched] = useState<string[]>([])
  const valid = list.filter((p) => humans.includes(p.id)).map((p) => p.id)
  function adjust(next: Settings) {
    if (valid.length === list.length) setHumans(seats(next).map((p) => p.id))
    else if (valid.length && !seats(next).some((p) => humans.includes(p.id)))
      setHumans([valid[0].startsWith('runner') ? 'runner1' : 'hunter1'])
  }
  function change(patch: Partial<Settings>) {
    const next=resizeTeams(settings,patch)
    adjust(next)
    setDraft({ ...draft, [key]: next })
    if (!touched.includes(key)) setTouched([...touched, key])
  }
  function create() {
    if (!ok) return
    for (const id of touched) save('settings:' + id, draft[id])
    go({ map, settings, humans: valid, seed: seed === '' ? newSeed() : Number(seed) })
  }
  if (browsing) return <Archive {...history} close={() => browse(false)} />
  return (
    <Dialog
      title="新对局"
      close={close}
      wide
      actions={
        <button className={'archive-open' + (history.saved ? '' : ' warning')} onClick={() => browse(true)}>
          <History size={15} />
          本机存档{history.recent.length > 0 && <b>{history.recent.length}</b>}
        </button>
      }
    >
      <div className="preset-tabs">
        {tabs.map(([label, Icon], i) => (
          <button
            key={label}
            className={tab === i ? 'selected' : ''}
            aria-pressed={tab === i}
            onClick={() => setTab(i)}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>
      <div className="scroll-inner setup" key={tab}>
        {request && <PreviewCommission map={map} tickets={tickets} humans={valid} request={request} />}
        {tab === 0 && (
          <>
            <div className="mode-options">
              {modeIds.map((id) => {
                const Icon = modeIcons[id]
                return (
                  <button
                    key={id}
                    className={id === mode ? 'on' : ''}
                    aria-pressed={id === mode}
                    onClick={() => {
                      adjust(draft[cityBoard(city, id).id])
                      setMode(id)
                    }}
                  >
                    <Icon size={18} />
                    {modes[id].name}
                  </button>
                )
              })}
            </div>
            <p className="mode-desc">{modes[mode].desc}</p>
            <div className="row setup-heading">
              <h3>选择城市</h3>
              <button
                className="link-btn"
                onClick={() => {
                  const dest =
                    maps[
                      (maps.indexOf(map) + 1 + Math.floor(Math.random() * (maps.length - 1))) % maps.length
                    ]
                  adjust(draft[dest.id])
                  setCity(dest.name)
                }}
              >
                <Shuffle size={14} />
                {maps.length} 城随机
              </button>
            </div>
            <div className="city-options">
              {maps.map((m) => (
                <button
                  key={m.id}
                  aria-pressed={map.id === m.id}
                  className={map.id === m.id ? 'on' : ''}
                  onClick={() => {
                    adjust(draft[entry(m).id])
                    setCity(m.name)
                  }}
                >
                  <MiniMap map={m} />
                  <strong>{m.name}</strong>
                  <small>{m.title}</small>
                  <span className="city-counts">
                    {Object.keys(m.stations).length} 站 · {m.lines.length} <i>条</i>交路
                  </span>
                </button>
              ))}
            </div>
            <p className="note">{map.description}</p>
            <div className="row setup-snapshot">
              <div>
                <strong>
                  {settings.runners} 对 {settings.hunters}
                </strong>{' '}
                · 每人联络 {settings.contacts} 站 · {settings.gates} 个随机出口 · {settings.rounds} 轮上限
              </div>
              <button className="link-btn" onClick={() => setTab(2)}>
                调整参数 <ChevronRight size={14} />
              </button>
            </div>
            {!request && <PreviewCommission map={map} tickets={tickets} humans={valid} />}
          </>
        )}
        {tab === 1 && (
          <>
            <div className="row setup-heading">
              <h3>
                {map.name} · {modes[mode].name}
              </h3>
              <div className="segments">
                {(['runner', 'hunter', 'local', 'watch'] as const).map((mode, i) => (
                  <button
                    key={mode}
                    className={
                      (i < 2 && valid.length === 1 && valid[0].startsWith(mode)) ||
                      (i === 2 && valid.length === list.length) ||
                      (i === 3 && valid.length === 0)
                        ? 'on'
                        : ''
                    }
                    onClick={() => setHumans(i === 3 ? [] : i === 2 ? list.map((p) => p.id) : [mode + '1'])}
                  >
                    {['我来逃', '我来追', '同屏轮流', '全 AI'][i]}
                  </button>
                ))}
              </div>
            </div>
            <div className="team-counts">
              <div className="count-tools">
                <div role="group" aria-label="逃方人数">
                  <span>逃方</span>
                  {runnerCounts.map(n=><button key={n} aria-label={n+' 名逃方'} aria-pressed={settings.runners===n} onClick={()=>change({runners:n})}>{n}</button>)}
                </div>
                <div role="group" aria-label="追方人数">
                  <span>追方</span>
                  {hunterCounts.map(n=><button key={n} aria-label={n+' 名追方'} aria-pressed={settings.hunters===n} disabled={n<ratio.min} onClick={()=>change({hunters:n})}>{n}</button>)}
                </div>
              </div>
              <div className="count-advice" aria-live="polite">
                <strong>{settings.runners} 逃 {settings.hunters} 追</strong>
                <span>撤离 {ratio.win} 人获胜{ratio.draw?'，'+ratio.draw+' 人平局':''}</span>
                <span>{settings.gates} 个出口</span>
                <span>建议配 {ratio.min}–{ratio.max} 名追方</span>
              </div>
              {ratio.challenge&&<div className="count-warning" role="status">
                <span>挑战组合 · 追方有更多人手封路，扫描次数仍由全队共享。</span>
                <button className="link-btn" onClick={()=>change({hunters:suggestion})}>改为 {suggestion} 追</button>
              </div>}
            </div>
            <p className="note">
              点席位切换玩家和电脑。双方分别盲选角色、技能与出生站。锁定后公开阵容，逃方起点保密。
            </p>
            <div className="public-seats">
              {(['runner', 'hunter'] as const).map((side) => (
                <section key={side}>
                  <h4 style={{ color: teamColor[side] }}>
                    {teamName[side]} · {side === 'runner' ? '中心区' : '外围区'}
                  </h4>
                  {list
                    .filter((p) => p.side === side)
                    .map((p) => {
                      const manual = valid.includes(p.id)
                      return (
                        <button
                          key={p.id}
                          aria-pressed={manual}
                          onClick={() =>
                            setHumans(manual ? humans.filter((n) => n !== p.id) : [...humans, p.id])
                          }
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
            <p className="note">
              本机轮流交接，队友可以一起商量。电脑席位在本机离线行动。正式出发后开始计时，交接与暂停不计时。
            </p>
          </>
        )}
        {tab === 2 && (
          <div className="params">
            <div className="row setup-heading">
              <h3>
                {map.name} · {modes[mode].name}
              </h3>
              <button
                className="link-btn"
                onClick={() => {
                  adjust(map.settings)
                  if (!touched.includes(key)) setTouched([...touched, key])
                  setDraft({ ...draft, [key]: map.settings })
                }}
              >
                <RotateCcw size={13} />
                恢复推荐参数
              </button>
            </div>
            {mode === 'full' && (
              <>
                <div className="team-presets" role="group" aria-label="对局规模">
                  {sizePresets(map, settings).map(({ name, patch, active }) => (
                    <button key={name} aria-pressed={active} onClick={() => change(patch)}>
                      {name}
                      <strong>
                        {patch.runners} 对 {patch.hunters}
                      </strong>
                    </button>
                  ))}
                </div>
                <p className="note">
                  切换规模会调整人数、骰面、探测与出口。进入盲选后可自行选择角色、技能及站位。
                </p>
              </>
            )}
            <p className="note win-threshold" aria-live="polite">
              逃方 {settings.runners} 人中，至少 {ratio.win} 人撤离获胜。
              {!!ratio.draw && <>恰好 {ratio.draw} 人撤离则平局。</>}
              建议配 {ratio.min}–{ratio.max} 名追方。{ratio.challenge && '当前为挑战组合，追方有更多人手封路。'}
              {zone && (
                <>
                  <br />
                  {zone !== map.deployment && '海湾通道狭窄，大队扩大集结区。'}追方优先从距
                  {map.runnerStarts[0]} {zone.min}–{zone.max} 站的区域出发，候选不足时向外扩展。
                  {zone.near && (
                    <>
                      近端从{zone.near.pool.join('、')}中开{zone.near.count}处。
                    </>
                  )}
                </>
              )}
            </p>
            <div className="knobs">
              {knobs.map(([key, name, lo, hi]) => (
                <label key={key}>
                  {name}
                  <select
                    aria-label={name}
                    value={settings[key]}
                    onChange={(e) => change({ [key]: Number(e.target.value) })}
                  >
                    {Array.from(
                      { length: (key === 'gates' ? Math.min(hi, map.exits.length - 1) : hi) - lo + 1 },
                      (_, i) => lo + i,
                    ).map((n) => (
                      <option
                        value={n}
                        key={n}
                        disabled={
                          key === 'gates'
                            ? n <= settings.runners + settings.hunters
                            : key === 'hunters' && n <= settings.runners
                        }
                      >
                        {(key === 'interval' || key === 'contacts') && n === 0 ? '关闭' : n}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <p className="note">
              骰面从 1 到上限等概率掷出。第 2
              轮起可用情报点和本次全部移动扫描一个区域。全队至少隔一轮才能再次使用。出口至少比总人数多 1
              个。联络站数设为 0 可直接前往撤离点，设为 2 须在两处相距足够远的站停靠。全城事件从第 2
              轮开始，间隔设为 0 可关闭。
            </p>
            <div className="seed-pick">
              <label>
                地图种子
                <input
                  value={seed}
                  placeholder="留空随机"
                  maxLength={10}
                  inputMode="numeric"
                  onChange={(e) => setSeed(e.target.value.trim())}
                  aria-invalid={!ok}
                />
              </label>
              <button className="link-btn" onClick={() => setSeed(String(today()))}>
                <CalendarClock size={14} />
                今日地图
              </button>
              <button className="link-btn" onClick={() => setSeed('')}>
                <Dices size={14} />
                随机
              </button>
            </div>
            <p className="note" role="status">
              {ok
                ? '配置按城市和赛制分别保存。相同种子可复现公共站点和可选区域，私密部署单独决定。'
                : '请输入 0 到 4294967295 的整数。'}
            </p>
          </div>
        )}
      </div>
      <div className="dialog-foot setup-foot">
        <button className="preset-info" onClick={() => setTab(tab === 1 ? 0 : 1)}>
          <span>
            <b>
              {map.name} · {modes[mode].name}
            </b>
            <small>
              {valid.length ? valid.length + ' 名玩家' : '观战'} · {list.length - valid.length} 名独立 AI
            </small>
          </span>
          <ChevronRight size={15} />
        </button>
        {tab === 0 && (
          <button className="secondary select-team" onClick={() => setTab(1)}>
            <UsersRound size={16} />
            选择席位
          </button>
        )}
        <button className="primary" onClick={create} disabled={!ok}>
          {valid.length ? '进入盲选' : '开始观战'} <ArrowRight size={17} />
        </button>
      </div>
    </Dialog>
  )
}
