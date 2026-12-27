import { Loadout } from './Loadout'
import { pairing } from '../game/links'
import { abilities, equipped } from '../game/abilities'
import { draftLineup } from '../game/lineup'
import { Shuffle } from 'lucide-react'
import { useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Bot,
  UserRound,
  SlidersHorizontal,
  RotateCcw,
  ArrowRight,
} from 'lucide-react'
import { Dialog, Face, teamName, teamColor } from './shared'
import { fresh, save, seats, settingsFor, type Session } from './session'
import { boards, entry } from '../maps/catalog'
import type { BoardMap, Settings } from '../game/types'
import { roles } from '../game/roles'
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
  | 'gates'
  | 'transfer'
const knobs: [Values, string, number, number][] = [
  ['runners', '逃跑者', 2, 4],
  ['hunters', '追踪者', 3, 7],
  ['runnerDie', '逃方骰面', 2, 8],
  ['hunterDie', '追方骰面', 2, 8],
  ['rounds', '回合上限', 5, 30],
  ['gates', '撤离点数', 6, 22],
  ['radius', '侦测站数', 1, 4],
  ['transfer', '换乘修正', -1, 1],
  ['chances', '机会站数', 0, 70],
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
  const [city, setCity] = useState(session.s.map.name)
  const maps = boards.map((e) => e.board)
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
    next.gates = Math.min(map.exits.length - 1, Math.max(next.gates, next.hunters + next.runners + 1))
    adjust(next)
    setDraft({ ...draft, [key]: next })
    setPicking('')
  }
  function create() {
    for (const id of Object.keys(draft)) save('settings:' + id, draft[id])
    go(fresh(map, settings, valid))
  }
  const seat = list.find((p) => p.id === picking)
  if (seat) return <Loadout seat={seat} settings={settings} close={() => setPicking('')} change={change} />
  return (
    <Dialog title="新对局" close={close} wide>
      <div className="scroll-inner setup">
        <div className="row setup-heading">
          <h3>选择城市</h3>
          <small>{maps.length} 张全网棋盘</small>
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
                {Object.keys(m.stations).length} 站 · {m.lines.length} 条交路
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
        <div className="row draft-help">
          <small>点击席位选择角色和主动技能。相邻同队席位联动，末位连首位。</small>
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
                    {role.skill} <span>被动</span>　
                    {abilities[equipped(p.role, settings.abilities?.[p.id])].name} <span>主动</span>
                    <small>联动 · {bond.name}</small>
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
            </div>
          )
        })}
        <button className="param-trigger row" aria-expanded={more} onClick={() => setMore(!more)}>
          <SlidersHorizontal size={16} />
          地图参数
          <span>
            随机出口 · {settings.rounds} 回合 · D{settings.runnerDie} / D{settings.hunterDie}
          </span>
          {more ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </button>
        {more && (
          <div className="params">
            <p className="note">
              逃方看见所有追方。追方轮流主动探测，近距获得站名，远距获得方向和距离。每局随机抽取出口、出生站和机会站。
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
