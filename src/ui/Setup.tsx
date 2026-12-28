import { typicalGame, timeLabel } from './duration'
import { Formation } from './Formation'
import { Link2 } from 'lucide-react'
import { Loadout } from './Loadout'
import { pairing } from '../game/links'
import { abilities, equipped } from '../game/abilities'
import { draftLineup } from '../game/lineup'
import { sizePresets } from '../teamSizes'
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
import { Dialog, Face, teamName, teamColor } from './shared'
import { fresh, save, seats, settingsFor, type Session } from './session'
import { boards, entry, cityBoard, modes, modeIds, type Mode } from '../maps/catalog'
import type { BoardMap, Settings } from '../game/types'
import { roles, organizations } from '../game/roles'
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
  ['阵容与技能', UsersRound],
  ['对局参数', SlidersHorizontal],
] as const
const modeIcons = { full: Route, express: ArrowLeftRight, night: MoonStar, relay: TicketCheck, orbit: Orbit }
function today() {
  const d = new Date()
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()
}

export function Setup({
  speed,
  session,
  history,
  go,
  close,
  request,
  tickets,
}: {
  speed: number
  session: Session
  history: ArchiveControls
  go: (game: Session) => void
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
  const pace = typicalGame(map, settings)
  const zone = deploymentZone(map, settings)
  const [humans, setHumans] = useState(request ? [request.side + '1'] : session.humans)
  const [picking, setPicking] = useState('')
  const [arranging, arrange] = useState(false)
  const [browsing, browse] = useState(false)
  const [touched, setTouched] = useState<string[]>([])
  const valid = list.filter((p) => humans.includes(p.id)).map((p) => p.id)
  function adjust(next: Settings) {
    if (valid.length === list.length) setHumans(seats(next).map((p) => p.id))
    else if (valid.length && !seats(next).some((p) => humans.includes(p.id)))
      setHumans([valid[0].startsWith('runner') ? 'runner1' : 'hunter1'])
    setPicking('')
  }
  function change(patch: Partial<Settings>) {
    const next = { ...settings, ...patch }
    next.hunters = Math.max(next.hunters, next.runners + 1)
    next.gates = Math.min(map.exits.length - 1, Math.max(next.gates, next.hunters + next.runners + 1))
    adjust(next)
    setDraft({ ...draft, [key]: next })
    if (!touched.includes(key)) setTouched([...touched, key])
    setPicking('')
  }
  function create() {
    if (!ok) return
    for (const id of touched) save('settings:' + id, draft[id])
    go(fresh(map, settings, valid, seed === '' ? undefined : Number(seed)))
  }
  const seat = list.find((p) => p.id === picking)
  if (browsing) return <Archive {...history} close={() => browse(false)} />
  if (arranging)
    return (
      <Formation
        settings={settings}
        initial={valid[0]?.startsWith('hunter') ? 'hunter' : 'runner'}
        close={() => arrange(false)}
        apply={(next) => {
          change(next)
          arrange(false)
        }}
      />
    )
  if (seat) return <Loadout seat={seat} settings={settings} close={() => setPicking('')} change={change} />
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
                · {settings.gates} 个随机出口 · {settings.rounds} 轮上限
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
            {pace && (
              <details className="duration">
                <summary>
                  <strong>{timeLabel(pace, valid, speed)}</strong>
                  <span>平均 {pace.rounds.toFixed(1)} 轮</span>
                  <span>估算依据</span>
                </summary>
                <p>
                  程序模拟每局平均行动 {pace.actions.toFixed(1)} 次，每名逃方约{' '}
                  {((pace.actions - pace.hunterActions) / pace.runners).toFixed(1)} 次，每名追方约{' '}
                  {(pace.hunterActions / pace.hunters).toFixed(1)} 次。
                  {valid.length > 0 && '按每次真人操作 30 秒估算，选角和交接另计。'}
                  {valid.length < list.length && '电脑按 ' + speed + ' 倍速估算。'}
                  实际时长取决于路线和操作节奏。
                </p>
              </details>
            )}
            <div className="row draft-help">
              <small>点头像换角色和技能。同队相邻席位联动。</small>
              <button className="link-btn to-formation" onClick={() => arrange(true)}>
                <Link2 size={15} />
                联动编排
              </button>
              <button
                className="link-btn"
                onClick={() => change(draftLineup(settings, Math.floor(Math.random() * 4294967296)))}
              >
                <Shuffle size={14} />
                随机阵容
              </button>
            </div>
            {list.map((p) => {
              const side = list.filter((q) => q.side === p.side)
              const bond = pairing(p.role, side[(p.index + 1) % side.length].role)!
              const role = roles[p.role],
                org = organizations[role.org],
                skill = abilities[equipped(p.role, settings.abilities?.[p.id])],
                manual = humans.includes(p.id),
                open = picking === p.id
              return (
                <div className="seat" key={p.id}>
                  <div className="row">
                    <button
                      aria-label={p.id + ' · 配置' + role.name}
                      aria-description={
                        org.name + ' · 被动 ' + role.skill + ' · 主动 ' + skill.name + ' · 联动 ' + bond.name
                      }
                      className="seat-info"
                      onClick={() => setPicking(open ? '' : p.id)}
                    >
                      <Face id={p.role} />
                      <span className="seat-character">
                        <strong style={{ color: teamColor[p.side] }}>{role.name}</strong>
                        <small className="seat-index">
                          {teamName[p.side]} {p.index + 1}
                        </small>
                        <small className="seat-compact-org" style={{ color: org.color }}>
                          {org.name}
                        </small>
                      </span>
                      <span className="seat-skill">
                        <span>
                          <i>被动</i>
                          {role.skill}
                        </span>
                        <span>
                          <i>主动</i>
                          {skill.name}
                        </span>
                      </span>
                      <span className="seat-bond">
                        <span style={{ color: org.color }}>{org.name}</span>
                        <small>
                          <Link2 aria-hidden="true" size={13} />
                          {bond.name}
                        </small>
                      </span>
                      <ChevronRight className="seat-arrow" size={15} />
                    </button>
                    <button
                      className={'seat-mode' + (manual ? ' manual' : '')}
                      aria-pressed={manual}
                      aria-label={role.name + ' · ' + (manual ? '切换为 AI' : '切换为玩家')}
                      onClick={() => setHumans(manual ? humans.filter((h) => h !== p.id) : [...humans, p.id])}
                    >
                      {manual ? <UserRound size={15} /> : <Bot size={16} />}
                      {manual ? '玩家' : 'AI'}
                    </button>
                  </div>
                </div>
              )
            })}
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
                恢复推荐参数与阵容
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
                  切换规模会调整人数、骰面、探测与出口。推荐阵容随规模更新，保留自选角色和技能。
                </p>
              </>
            )}
            <p className="note win-threshold" aria-live="polite">
              逃方 {settings.runners} 人中，至少 {Math.floor(settings.runners / 2) + 1} 人撤离获胜。
              {settings.runners % 2 === 0 && <>恰好 {settings.runners / 2} 人撤离则平局。</>}
              {zone && (
                <>
                  <br />
                  {zone !== map.deployment && '海湾通道狭窄，大队扩大集结区。'}追方在距{map.runnerStarts[0]}{' '}
                  {zone.min}–{zone.max} 站的区域出发。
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
                        {key === 'interval' && n === 0 ? '关闭' : n}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <p className="note">
              骰面从 1
              到上限等概率掷出。每名追方每轮探测一次，侦测范围内可定位未隐身的逃方。出口至少比总人数多 1
              个。全城事件从第 2 轮开始，间隔设为 0 可关闭。
            </p>
            <div className="seed-pick">
              <label>
                开局种子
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
                今日同局
              </button>
              <button className="link-btn" onClick={() => setSeed('')}>
                <Dices size={14} />
                随机
              </button>
            </div>
            <p className="note" role="status">
              {ok
                ? '配置按城市和赛制分别保存。相同版本、棋盘、配置和种子可复现开局。'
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
            配置阵容
          </button>
        )}
        <button className="primary" onClick={create} disabled={!ok}>
          开始新对局 <ArrowRight size={17} />
        </button>
      </div>
    </Dialog>
  )
}
