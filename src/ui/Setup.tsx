import { useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Bot,
  UserRound,
  SlidersHorizontal,
  RotateCcw,
  Check,
  ArrowRight,
} from 'lucide-react'
import { Dialog, Face, teamName, visionName, teamColor } from './shared'
import { fresh, save, seats, settingsFor, type Session } from './session'
import { boards, catalog, entry, modes, type Mode } from '../maps/catalog'
import type { BoardMap, Settings, Vision } from '../game/types'
import { roleIds, roles } from '../game/roles'
import { trackPath } from './layout'

type Values =
  | 'runners'
  | 'hunters'
  | 'rounds'
  | 'runnerDie'
  | 'hunterDie'
  | 'chances'
  | 'refresh'
  | 'radius'
  | 'pulse'
  | 'transfer'
const knobs: [Values, string, number, number][] = [
  ['runners', '逃跑者', 1, 2],
  ['hunters', '追踪者', 2, 5],
  ['runnerDie', '逃方骰面', 2, 8],
  ['hunterDie', '追方骰面', 2, 8],
  ['rounds', '回合上限', 5, 30],
  ['pulse', '定位间隔', 1, 6],
  ['radius', '侦测站数', 1, 4],
  ['transfer', '换乘修正', -1, 1],
  ['chances', '机会站数', 0, 40],
  ['refresh', '刷新间隔', 1, 6],
]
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

export function Setup({
  session,
  go,
  close,
}: {
  session: Session
  go: (game: Session) => void
  close: () => void
}) {
  const [mode, setMode] = useState(entry(session.s.map).mode)
  const [city, setCity] = useState(session.s.map.name)
  const maps = catalog.map((group) => group[mode])
  const map = maps.find((m) => m.name === city)!
  const key = entry(map).id
  const [draft, setDraft] = useState<Record<string, Settings>>(() =>
    Object.fromEntries(boards.map((e) => [e.id, settingsFor(e.board)])),
  )
  const settings = draft[key],
    list = seats(settings)
  const [humans, setHumans] = useState(session.humans)
  const [picking, setPicking] = useState('')
  const [more, setMore] = useState(false)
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
    adjust(next)
    setDraft({ ...draft, [key]: next })
    setPicking('')
  }
  function swap(seat: (typeof list)[number], role: string) {
    const key = seat.side === 'runner' ? 'runnerRoles' : 'hunterRoles'
    const all = [...(settings[key] || roleIds(seat.side))]
    const at = all.indexOf(role)
    all[at] = all[seat.index]
    all[seat.index] = role
    change({ [key]: all })
  }
  function create() {
    for (const id of Object.keys(draft)) save('settings:' + id, draft[id])
    go(fresh(map, settings, valid))
  }
  return (
    <Dialog title="新对局" close={close} wide>
      <div className="scroll-inner setup">
        <div className="segments mode-tabs">
          {(Object.keys(modes) as Mode[]).map((id) => (
            <button
              key={id}
              className={mode === id ? 'on' : ''}
              onClick={() => {
                const cityMap = catalog.find((group) => group[id].name === city)![id]
                adjust(draft[entry(cityMap).id])
                setMode(id)
              }}
            >
              {modes[id].name}
            </button>
          ))}
        </div>
        <div className="city-options">
          {maps.map((m) => (
            <button
              key={m.id}
              className={map.id === m.id ? 'on' : ''}
              onClick={() => {
                adjust(draft[entry(m).id])
                setCity(m.name)
              }}
            >
              <MiniMap map={m} />
              <strong>{m.name}</strong>
              <small>{m.title}</small>
              <span>
                {Object.keys(m.stations).length} 站 · {m.exits.length} 撤离点
              </span>
            </button>
          ))}
        </div>
        <p className="note">{map.description}</p>
        <div className="row setup-heading">
          <h3>玩家与角色</h3>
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
        <p className="note">每名 AI 独立决策。点击席位可更换角色，点击右侧切换玩家或 AI。</p>
        {list.map((p) => {
          const role = roles[p.role],
            manual = humans.includes(p.id),
            open = picking === p.id
          return (
            <div className="seat" key={p.id}>
              <div className="row">
                <button className="seat-info" onClick={() => setPicking(open ? '' : p.id)}>
                  <Face id={p.role} />
                  <span>
                    <strong style={{ color: teamColor[p.side] }}>{role.name}</strong>
                    <small>
                      {teamName[p.side]} {p.index + 1}
                    </small>
                  </span>
                  <span className="seat-skill">
                    {role.skill} · {role.desc}
                  </span>
                  <ChevronDown size={15} />
                </button>
                <button
                  className={'seat-mode' + (manual ? ' manual' : '')}
                  onClick={() => setHumans(manual ? humans.filter((h) => h !== p.id) : [...humans, p.id])}
                >
                  {manual ? <UserRound size={15} /> : <Bot size={16} />}
                  {manual ? '玩家' : 'AI'}
                </button>
              </div>
              {open && (
                <div className="pick-roles">
                  {roleIds(p.side).map((id) => (
                    <button key={id} onClick={() => swap(p, id)}>
                      <Face id={id} />
                      <span>
                        <b>
                          {roles[id].name} · {roles[id].skill}
                        </b>
                        {roles[id].desc}
                      </span>
                      {id === p.role ? <Check size={16} /> : list.some((u) => u.role === id) ? '对调' : ''}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )
        })}
        <button className="param-trigger row" aria-expanded={more} onClick={() => setMore(!more)}>
          <SlidersHorizontal size={16} />
          地图参数
          <span>
            {visionName[settings.vision]} · {settings.rounds} 回合 · D{settings.runnerDie} / D
            {settings.hunterDie}
          </span>
          {more ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </button>
        {more && (
          <div className="params">
            <div className="row">
              <b>位置可见性</b>
              <div className="segments">
                {(['probe', 'open', 'pulse', 'fog'] as Vision[]).map((v) => (
                  <button
                    className={settings.vision === v ? 'on' : ''}
                    key={v}
                    onClick={() => change({ vision: v })}
                  >
                    {visionName[v]}
                  </button>
                ))}
              </div>
            </div>
            {settings.vision === 'probe' && (
              <p className="note">
                逃方能看见所有追踪者。追方每人每轮一次主动探测，近距给出站名，远距提供方位及距离区间。
              </p>
            )}
            <div className="knobs">
              {knobs.map(([key, name, lo, hi]) => (
                <label key={key}>
                  {name}
                  <select
                    aria-label={name}
                    disabled={
                      (settings.vision === 'open' && ['pulse', 'radius'].includes(key)) ||
                      (settings.vision === 'probe' && key === 'pulse')
                    }
                    value={settings[key]}
                    onChange={(e) => change({ [key]: Number(e.target.value) })}
                  >
                    {Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map((n) => (
                      <option value={n} key={n} disabled={key === 'hunters' && n <= settings.runners}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <div className="row">
              <small>按城市分别保存。自定义阵容与数值会影响胜率。</small>
              <button
                className="link-btn"
                onClick={() => {
                  adjust(map.settings)
                  setDraft({ ...draft, [key]: map.settings })
                }}
              >
                <RotateCcw size={13} />
                恢复推荐
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="dialog-foot">
        <small>
          {valid.length ? valid.length + ' 名玩家' : '观战模式'} · {list.length - valid.length} 名独立 AI
        </small>
        <button className="primary" onClick={create}>
          开始新对局 <ArrowRight size={17} />
        </button>
      </div>
    </Dialog>
  )
}
