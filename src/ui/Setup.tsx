import { typicalScans, scanRadius } from '../game/intel'
import { teamOptions, runnerCounts, hunterCounts, matchup, resizeTeams } from '../teamSizes'
import { Archive, type ArchiveControls } from './Archive'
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
import { boards, entry, cityBoard, modes, scaleOf } from '../maps/catalog'
import type { BoardMap, Settings } from '../game/types'
import { trackPath } from './layout'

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

const tabs = [
  ['地图选择', MapIcon],
  ['人数与席位', UsersRound],
  ['本城规则', SlidersHorizontal],
] as const
const modeIcons = { full: Route, express: ArrowLeftRight, night: MoonStar, relay: TicketCheck, orbit: Orbit }
function today() {
  const d = new Date()
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()
}

export function Setup({
  session,
  selectCity,
  initialCity,
  initialSide,
  history,
  go,
  close,
  request,
  tickets,
}: {
  session: Session
  selectCity?: (id: string) => void
  initialCity?: string
  initialSide?: 'hunter' | 'runner'
  history: ArchiveControls
  go: (game: Preparation) => void
  close: () => void
  request?: Contract
  tickets: string[]
}) {
  const initial = request ? cityBoard(request.city) : initialCity ? cityBoard(initialCity) : session.s.map
  const [city, setSelectedCity] = useState(initial.name)
  function setCity(name: string) {
    setSelectedCity(name)
    selectCity?.(cityBoard(name).id)
  }
  const [scale, setScale] = useState('全部')
  const [tab, setTab] = useState(0)
  const [seed, setSeed] = useState('')
  const ok = seed === '' || (/^\d{1,10}$/.test(seed) && Number(seed) < 4294967296)
  const maps = boards.filter((e) => scale === '全部' || scaleOf(e.board) === scale).map((e) => e.board)
  const map = cityBoard(city)
  const mode = map.mode!
  const ModeIcon = modeIcons[mode]
  const key = entry(map).id
  const [draft, setDraft] = useState<Record<string, Settings>>(() =>
    Object.fromEntries(boards.map((e) => [e.id, settingsFor(e.board)])),
  )
  const settings = draft[key],
    list = seats(settings)
  const zone = map.deployment
  const ratio = matchup(map, settings)
  const suggestion = ratio.suggested
  const combinations = teamOptions(map)
  const [humans, setHumans] = useState(() => {
    const preferred = request?.side ?? initialSide
    if (preferred) return [preferred + '1']
    if (session.humans.length === session.s.players.length) return list.map((p) => p.id)
    const valid = session.humans.filter((id) => list.some((p) => p.id === id))
    if (session.humans.length && !valid.length)
      return [session.humans[0].startsWith('runner') ? 'runner1' : 'hunter1']
    return valid
  })
  const [browsing, browse] = useState(false)
  const [touched, setTouched] = useState<string[]>([])
  const valid = list.filter((p) => humans.includes(p.id)).map((p) => p.id)
  function adjust(next: Settings) {
    if (valid.length === list.length) setHumans(seats(next).map((p) => p.id))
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
            <div className="city-filters" role="group" aria-label="筛选地图规模">
              {['全部', '小型', '中型', '大型'].map((id) => {
                const group = boards.filter((e) => id === '全部' || scaleOf(e.board) === id)
                return (
                  <button
                    key={id}
                    aria-pressed={id === scale}
                    onClick={() => {
                      if (!group.some((e) => e.id === key)) {
                        const chosen = group[0]
                        adjust(draft[chosen.id])
                        setCity(chosen.board.name)
                      }
                      setScale(id)
                    }}
                  >
                    {id} <small>{group.length}</small>
                  </button>
                )
              })}
            </div>
            <div className="city-signature" aria-live="polite">
              <div>
                <ModeIcon size={17} />
                <b>
                  {map.title} · {modes[mode].name}
                </b>
                <span>
                  {settings.runners} 逃 {settings.hunters} 追 · {settings.rounds} 轮
                </span>
              </div>
              <p>{modes[mode].desc}</p>
            </div>
            <div className="row setup-heading">
              <h3>选择地图</h3>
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
                {maps.length} 图随机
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
                  <strong>{m.title}</strong>
                  <small>{modes[m.mode!].name}</small>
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
                查看规则 <ChevronRight size={14} />
              </button>
            </div>
            {!request && <PreviewCommission map={map} tickets={tickets} humans={valid} />}
          </>
        )}
        {tab === 1 && (
          <>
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
                  {runnerCounts.map((n) => (
                    <button
                      key={n}
                      aria-label={n + ' 名逃方'}
                      aria-pressed={settings.runners === n}
                      disabled={!combinations.some((c) => c.runners === n)}
                      onClick={() => change({ runners: n })}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <div role="group" aria-label="追方人数">
                  <span>追方</span>
                  {hunterCounts.map((n) => (
                    <button
                      key={n}
                      aria-label={n + ' 名追方'}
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
                  {settings.runners} 逃 {settings.hunters} 追
                </strong>
                <span>
                  撤离 {ratio.win} 人获胜{ratio.draw ? '，' + ratio.draw + ' 人平局' : ''}
                </span>
                <span>{settings.gates} 个出口</span>
                <span>
                  {combinations.length === 1
                    ? '本城固定人数'
                    : '建议配 ' +
                      (ratio.min === ratio.max ? ratio.min : ratio.min + '–' + ratio.max) +
                      ' 名追方'}
                </span>
              </div>
              {ratio.challenge && (
                <div className="count-warning" role="status">
                  <span>挑战组合 · 追方有更多人手封路，扫描次数仍由全队共享。</span>
                  <button className="link-btn" onClick={() => change({ hunters: suggestion })}>
                    改为 {suggestion} 追
                  </button>
                </div>
              )}
            </div>
            {combinations.length > 1 && (
              <div className="crew-restore">
                <span>
                  {map.title}推荐 {map.settings.runners} 逃 {map.settings.hunters} 追 · 本城有{' '}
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
            <p className="note">
              点席位切换玩家和电脑。双方从已拥有的英雄和已解锁的技能中盲选，再各自部署。锁定后公开阵容，逃方起点保密。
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
            <div className="city-signature">
              <div>
                <ModeIcon size={17} />
                <b>{map.title}</b>
                <span>{modes[mode].name}</span>
              </div>
              <p>{map.description}</p>
              <p>{modes[mode].desc}</p>
            </div>
            <div className="city-facts">
              {[
                ['逃方 / 追方', settings.runners + ' / ' + settings.hunters + ' 人'],
                ['骰面上限 · 逃 / 追', settings.runnerDie + ' / ' + settings.hunterDie + ' 点'],
                ['回合上限', settings.rounds + ' 轮'],
                ['末端抽签', map.exits.length + ' 选 ' + settings.gates],
                ['每人停靠联络', settings.contacts + ' 站'],
                ['小圈 / 区域 / 广域', typicalScans(map).join(' / ') + ' 站'],
                ['机会站', settings.chances + ' 站'],
                ['机会刷新', '每 ' + settings.refresh + ' 轮'],
                ['全城事件', '每 ' + settings.interval + ' 轮'],
              ].map(([n, t]) => (
                <div key={n}>
                  <small>{n}</small>
                  <b>{t}</b>
                </div>
              ))}
            </div>
            <p className="note">
              三种圈的站数是用全图各站作圆心时的覆盖中位数。线路监听从选中站沿线向两侧各延伸最多{' '}
              {scanRadius(map, 'line')} 站，至多覆盖半条线。以上均未计技能、道具和事件。
            </p>
            <p className="note win-threshold">
              逃方至少 {ratio.win} 人撤离获胜。{!!ratio.draw && <>恰好 {ratio.draw} 人撤离则平局。</>}
              {zone && (
                <>
                  追方优先从距{map.runnerStarts[0]} {zone.min}–{zone.max} 站的区域出发，候选不足时向外扩展。
                </>
              )}
            </p>
            <p className="note">
              每座城市有一套固定规则。可在「人数与席位」查看本城支持的人数。联络站必须停靠，途中换线支付本站通道费。第
              2 轮起可用团队情报和本次全部移动扫描一个区域。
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
                ? '人数按城市保存。相同种子可复现公共站点和可选区域，私密部署单独决定。'
                : '请输入 0 到 4294967295 的整数。'}
            </p>
          </div>
        )}
      </div>
      <div className="dialog-foot setup-foot">
        <button className="preset-info" onClick={() => setTab(tab === 1 ? 0 : 1)}>
          <span>
            <b>
              {map.title} · {modes[mode].name}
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
