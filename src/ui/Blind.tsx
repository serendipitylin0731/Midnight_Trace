import { scanCost, scanOpens } from '../game/intel'
import { meetingRule } from '../game/operations'
import { RouteIcon, routeColors } from './RouteIcon'
import { Illustration } from './Illustrations'
import { useEffect, useMemo, useState, useRef, type CSSProperties } from 'react'
import {
  ArrowRight,
  ArrowLeft,
  Bot,
  Check,
  ChevronRight,
  CircleDashed,
  EyeOff,
  Link2,
  LockKeyhole,
  MapPin,
  ShieldCheck,
  Shuffle,
  UsersRound,
} from 'lucide-react'
import { abilities, equipped } from '../game/abilities'
import { roles, organizations } from '../game/roles'
import { pairing, linkDetail } from '../game/links'
import { allowedLineup, hasBond, type Roster } from '../game/availability'
import { draftLineup } from '../game/lineup'
import { fillTeamStarts, opening, type Opening, type Positions } from '../game/setup'
import { chooseStart } from '../game/deepseek'
import { requestDecision, failureText, type Computer } from './computer'
import { createGame } from '../game/engine'
import { distance } from '../game/rail'
import type { Side, Settings } from '../game/types'
import { asset } from './assets'
import { loadPage } from './transit'
import { cityScene } from './hub/cities'
import { FactionMark } from './Look'
import { modes } from '../maps/catalog'
import { Formation } from './Formation'
import { reachLabel } from '../game/sight'
import { Loadout } from './Loadout'
import { Face, Lines, teamName, teamColor, pad } from './shared'
import { fresh, newSeed, seats, type Preparation, type Session } from './session'
import { TacticalChart } from './TacticalChart'
import { stageById } from './hub/campaign'
import './blind.css'

const sides = ['runner', 'hunter'] as const
const field = (side: Side) => (side === 'runner' ? 'runners' : 'hunters')
const other = (side: Side) => (side === 'runner' ? 'hunter' : 'runner')

function privateDraft(t: Preparation, roster: Roster) {
  let settings = allowedLineup({ ...t.settings, abilities: {} }, roster, t.humans)
  for (const side of sides)
    if (!t.humans.some((id) => id.startsWith(side))) settings = draftLineup(settings, newSeed(), other(side))
  return settings
}
type Props = {
  ticket: Preparation
  units: Roster
  computer: Computer
  start: (g: Session) => void
  cancel: () => void
}

function Deployment({
  ticket,
  units,
  computer,
  start,
  cancel,
  settings,
  positions,
  zones,
}: Props & {
  positions: Positions
  settings: Settings
  zones: Opening
}) {
  const { map, seed, humans } = ticket
  // Keep completed choices private. A retry or a change of controller
  // should only ask for the remaining seats.
  const [starts] = useState(() => ({
    runners: positions.runners.slice(),
    hunters: positions.hunters.slice(),
  }))
  const [completed, mark] = useState(0)
  const [error, report] = useState('')
  const [attempt, retry] = useState(0)
  const total = settings.runners + settings.hunters - humans.length
  const launch = useRef(start)
  launch.current = start
  useEffect(() => {
    if (computer.available === null) return
    const controller = new AbortController()
    const ask = requestDecision(controller.signal)
    const { meetings, exits, checkpoints } = zones
    const goals = { meetings, exits, checkpoints }
    async function plan(side: Side) {
      const key = field(side)
      const locked = starts[key]
      if (!computer.remote) {
        const lineup = side === 'runner' ? settings.runnerRoles : settings.hunterRoles
        starts[key] = fillTeamStarts(map, side, zones[key], locked, seed, goals, lineup)
        return
      }
      for (let seat = 0; seat < locked.length; seat++) {
        if (locked[seat]) continue
        const station = await chooseStart(ask, map, settings, side, seat, zones[key], locked, goals)
        if (controller.signal.aborted) return
        locked[seat] = station
        mark((count) => count + 1)
      }
    }
    report('')
    Promise.all(sides.map(plan))
      .then(() => {
        if (controller.signal.aborted) return
        loadPage(
          'match',
          () => {
            if (!controller.signal.aborted)
              launch.current({ ...fresh(map, settings, humans, seed, starts, units), stage: ticket.stage })
          },
          map.title,
        )
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        controller.abort()
        report(failureText(error))
      })
    return () => controller.abort()
  }, [computer.remote, computer.available, attempt])
  return (
    <section className="handover private-curtain" style={{ '--accent': '#72dfda' } as CSSProperties}>
      <Bot size={36} />
      <small>{map.title} · 双方独立部署</small>
      <h2 aria-live="polite">
        {error ? 'DeepSeek · ' + error : '正在规划起点　' + completed + ' / ' + total}
      </h2>
      {error ? (
        <div className="row">
          <button className="secondary" onClick={() => computer.change(false)}>
            改用本地算法
          </button>
          <button className="primary" onClick={() => retry((n) => n + 1)}>
            重试
          </button>
        </div>
      ) : (
        <p>{computer.remote ? 'DeepSeek' : '电脑'} 正在根据联络站、出口和队友位置选择起点。</p>
      )}
      <button className="link-btn" onClick={cancel}>
        取消部署
      </button>
    </section>
  )
}

export function Blind(props: Props) {
  const { ticket, units, cancel } = props
  const { map, humans, seed } = ticket
  const stage = stageById(ticket.stage)
  const teams = sides.filter((side) => humans.some((id) => id.startsWith(side)))
  // Both teams draft against one snapshot, even if another tab upgrades a hero.
  const [roster] = useState(() => units)
  const [settings, set] = useState(() => privateDraft(ticket, roster))
  const [positions, update] = useState<Positions>(() => ({
    runners: Array(settings.runners).fill(''),
    hunters: Array(settings.hunters).fill(''),
  }))
  const [step, advance] = useState(0)
  const both = teams.length === 2
  const [sealed, cover] = useState(both)
  const [edit, pick] = useState('')
  const [activeSeat, activate] = useState<string>()
  const [target, select] = useState('')
  const [restarting, restart] = useState(false)
  const preview = useMemo(() => createGame(map, ticket.settings, seed), [ticket])
  const zones = useMemo(() => opening(map, ticket.settings, seed), [ticket])
  if (step === teams.length * 2)
    return (
      <Deployment
        {...props}
        units={roster}
        settings={allowedLineup(settings, roster, humans)}
        zones={zones}
        positions={positions}
      />
    )
  const side = teams[step % teams.length],
    runner = side === 'runner'
  const deploying = step >= teams.length
  const final = step === teams.length * 2 - 1
  const team = seats(settings).filter((p) => p.side === side)
  const players = team.filter((p) => humans.includes(p.id))
  const bots = team.filter((p) => !humans.includes(p.id))
  const seat = (players.find((p) => p.id === activeSeat) ?? players[0]).index
  const current = team.find((p) => p.id === edit)
  const key = field(side),
    options = zones[key],
    chosen = positions[key]
  const accent = teamColor[side]
  const style = { '--accent': accent } as CSSProperties
  const phase = deploying ? '选择出生站' : '阵容盲选'
  const placed = players.filter((p) => chosen[p.index]).length
  const done = placed === players.length
  function change(patch: Partial<Settings>) {
    set(allowedLineup({ ...settings, ...patch }, roster, humans))
    pick('')
  }
  function confirm() {
    if (deploying && !done) return
    if (!both && !deploying) return loadPage('deploy', nextStep)
    nextStep()
  }
  function nextStep() {
    advance(step + 1)
    activate(undefined)
    select('')
    cover(both)
  }
  function assign() {
    if (!available) return
    const next = [...chosen]
    next[seat] = target
    update({ ...positions, [key]: next })
    const unplaced = players.find((p) => !next[p.index])
    if (unplaced) {
      activate(unplaced.id)
      select('')
    }
  }
  function focus(i: number) {
    activate(team[i].id)
    select(chosen[i])
  }
  const nearest = target
    ? zones.meetings.slice().sort((a, b) => distance(map, a, target) - distance(map, b, target))[0]
    : ''
  const available = options.includes(target) && !chosen.some((n, i) => n === target && i !== seat)
  if (restarting)
    return (
      <section className="handover private-curtain" style={style}>
        <EyeOff size={32} />
        <h2>放弃本次盲选？</h2>
        <p>双方已选的特员、技能和出生站都会清空。</p>
        <div className="row">
          <button className="secondary" onClick={() => restart(false)}>
            继续盲选
          </button>
          <button className="primary" onClick={cancel}>
            返回设置
          </button>
        </div>
      </section>
    )
  if (sealed)
    return (
      <section className="handover private-curtain" style={style}>
        <LockKeyhole size={38} />
        <small>
          {map.title} · {phase}
        </small>
        <h1>
          请交给<span>{teamName[side]}</span>一方
        </h1>
        <p>让另一队暂时移开视线。队友可以共同商量，锁定后无法回看或修改。</p>
        <button className="primary" onClick={() => cover(false)}>
          仅本队查看 <ArrowRight size={17} />
        </button>
        <button className="link-btn" onClick={() => restart(true)}>
          重新设置
        </button>
      </section>
    )
  if (edit === 'formation')
    return (
      <Formation
        humans={humans}
        roster={roster}
        initial={side}
        settings={settings}
        close={() => pick('')}
        apply={change}
      />
    )
  if (current)
    return (
      <Loadout
        map={map}
        units={roster}
        seat={current}
        settings={settings}
        close={() => pick('')}
        change={change}
      />
    )
  return (
    <section key={step} className={'blind-room' + (deploying ? ' planning' : '')} style={style}>
      <img alt="" className="briefing-sky" src={asset(cityScene(map.id).file)} draggable={false} />
      <header>
        <button
          className="blind-back"
          onClick={() => restart(true)}
          aria-label={stage ? '返回主线' : '返回对局设置'}
        >
          <ArrowLeft size={19} />
        </button>
        <div>
          <small>
            {stage ? '主线 ' + stage.id + '　' : ''}
            {map.title} · {modes[map.mode ?? 'full'].name}　夜渡 {settings.runners} · 巡轨 {settings.hunters}
          </small>
          <h1>
            <FactionMark side={side} />
            {teamName[side]} <span>/ {phase}</span>
          </h1>
        </div>
        <div className="blind-stage">
          <span className={!deploying ? 'current' : ''}>
            {deploying ? <Check size={15} /> : <UsersRound size={15} />} 01 阵容
          </span>
          <ChevronRight size={15} />
          <span className={deploying ? 'current' : ''}>
            <MapPin size={15} />
            02 落点
          </span>
        </div>
      </header>
      <div className="blind-work">
        <div className="blind-city">
          <div className="blind-legend">
            <span style={{ color: accent }}>
              ● {runner ? '中心' : '外围'}抽选 {options.length} 站
            </span>
            {!!zones.meetings.length && (
              <span style={{ color: routeColors.meeting }}>
                <RouteIcon kind="meeting" size={15} /> 联络站
              </span>
            )}
            <span style={{ color: routeColors.exit }}>
              <RouteIcon kind="exit" size={15} /> 出口 {zones.exits.length}
            </span>
            {zones.checkpoints.length > 0 && (
              <span style={{ color: routeColors.stamp }}>
                <RouteIcon kind="stamp" size={15} /> 验票
              </span>
            )}
            <span>· 机会</span>
          </div>
          <TacticalChart
            key={step}
            map={map}
            options={options}
            meetings={zones.meetings}
            exits={zones.exits}
            tickets={zones.checkpoints}
            chances={preview.chances}
            target={target}
            pick={select}
            accent={accent}
            focus={deploying && runner ? options : undefined}
            pins={chosen.flatMap((station, i) =>
              station ? [{ station, color: i === seat ? '#ffdc7e' : accent, label: String(i + 1) }] : [],
            )}
          />
          <div className="blind-mission">
            <ShieldCheck size={19} />
            <span>
              {stage && <b className="blind-stage-goal">主目标 · {stage.goals[0].text}　</b>}
              {meetingRule(preview)}
              {runner
                ? '每个出口限用一次。你能看见巡轨署全员。'
                : '经过对手所在站即可抓获。第 ' +
                  scanOpens(map) +
                  ' 轮起可花 ' +
                  scanCost(map) +
                  ' 行动点和情报扫描，余点仍可移动。'}
              双方锁定后公开夜渡盟起点。巡轨署每轮免费获得随机区域的信号总数，假人计入，隐身免显。
              {map.mode === 'relay' && ' 夜渡盟还需途经验票站。'}
            </span>
          </div>
        </div>
        <aside className="blind-side">
          <div className="blind-tools">
            <b>{deploying ? '玩家落点 ' + placed + ' / ' + players.length : '本队 ' + team.length + ' 席'}</b>
            {!deploying && (
              <button onClick={() => pick('formation')}>
                <Link2 size={15} />
                联动编排
              </button>
            )}
            <button
              onClick={() => {
                if (!deploying) {
                  set(draftLineup(settings, newSeed(), other(side), roster, humans))
                  return
                }
                const picks = fillTeamStarts(
                  map,
                  side,
                  options,
                  players.map((p) => (done ? '' : chosen[p.index])),
                  newSeed(),
                )
                const next = chosen.slice()
                players.forEach((p, i) => {
                  next[p.index] = picks[i]
                })
                update({ ...positions, [key]: next })
                activate(players[0].id)
                select(picks[0])
              }}
            >
              <Shuffle size={14} />
              {!deploying ? '随机阵容' : done ? '重排落点' : chosen.some(Boolean) ? '补齐空位' : '一键部署'}
            </button>
          </div>
          <p>
            {deploying
              ? players.length === 1
                ? '从本局随机抽出的候选站中点选或搜索。联络站、验票站不可选。'
                : '先选席位，再点本局抽中的站。每站限一人，联络站和验票站不可选。'
              : '点击席位配置特员和技能。搭档联动需在特员档案中激活。'}
          </p>
          <div className="blind-list">
            {(deploying ? players : team).map((p) => {
              const i = p.index
              const role = roles[p.role],
                org = organizations[role.org],
                ability = abilities[equipped(p.role, settings.abilities?.[p.id])]
              const partner = team[(i + 1) % team.length].role
              const pair = pairing(p.role, partner)!
              const unlocked = hasBond(roster, p.role, partner)
              return (
                <button
                  key={p.id}
                  data-seat={p.id}
                  data-human={humans.includes(p.id)}
                  disabled={!deploying && !roster[p.role]}
                  className={'blind-seat' + (deploying && seat === i ? ' active' : '')}
                  aria-label={p.id + ' · ' + (deploying ? '选择出生站' : '配置' + role.name)}
                  onClick={() => (deploying ? focus(i) : pick(p.id))}
                >
                  <Face id={p.role} />
                  <span className="blind-member">
                    <strong>
                      {role.name}
                      <small>
                        {pad(i + 1)} · {role.rank} {roster[p.role] ? 'Lv.' + roster[p.role]?.level : '系统'} ·{' '}
                        {humans.includes(p.id) ? '玩家' : '电脑'}
                      </small>
                    </strong>
                    {deploying ? (
                      <span className="assigned">{chosen[i] || '待选出生站'}</span>
                    ) : (
                      <>
                        <span>
                          <em style={{ color: org.color }}>{org.name}</em>
                          <b
                            data-unlocked={unlocked}
                            title={(unlocked ? '已激活' : '未激活') + ' · ' + linkDetail(pair)}
                          >
                            {unlocked ? <Link2 size={12} /> : <LockKeyhole size={12} />}
                            {pair.name}
                            {unlocked ? '' : ' · 未激活'}
                          </b>
                        </span>
                        <span className="blind-skill">
                          <i>被动</i>
                          {role.skill} <i>主动</i>
                          {ability.name}
                        </span>
                        <span className="blind-distance">{reachLabel(p.role, map)}</span>
                      </>
                    )}
                  </span>
                  {deploying && chosen[i] ? <Check size={17} /> : <ChevronRight size={17} />}
                </button>
              )
            })}
            {deploying && bots.length > 0 && (
              <div className="auto-starts">
                <strong>
                  <Bot size={16} /> 电脑队友 · {bots.length} 人
                </strong>
                <span>玩家锁定后自动选站</span>
                <div>
                  {bots.map((p) => (
                    <span key={p.id}>
                      <Face id={p.role} />
                      {roles[p.role].name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
          {!deploying && team.length <= 4 && (
            <div className="chase-plan">
              <Illustration tile={runner ? 83 : 82} />
              <div>
                <b>{runner ? '隐身与诱饵' : '团队情报'}</b>
                {runner
                  ? '隐身能躲开视野和扫描，在原地留下假人还能制造错误信号。同站接触仍会被捕。'
                  : '扫描消耗 3–7 点团队情报。选用热成像或信号鉴别装备，区分真人和诱饵。'}
              </div>
            </div>
          )}
          {deploying && (
            <div className="birth-site">
              {target ? (
                <>
                  <div>
                    <strong>{target}</strong>
                    <Lines state={preview} name={target} />
                  </div>
                  <small>
                    {nearest ? '距联络站「' + nearest + '」' + distance(map, target, nearest) + ' 站' : ''}
                    {preview.chances.includes(target) && ' · 机会站'}
                  </small>
                </>
              ) : (
                <small>
                  <CircleDashed size={15} /> 请为{roles[team[seat].role].name}选择出生站
                </small>
              )}
              <button className="secondary" disabled={!available || chosen[seat] === target} onClick={assign}>
                {target && !available
                  ? '同队已有成员在此'
                  : target === chosen[seat] && target
                    ? '已部署在此'
                    : '将' + roles[team[seat].role].name + '部署到此站'}
              </button>
            </div>
          )}
          <div className="blind-lock">
            <small>
              <EyeOff size={14} /> 对方无法查看本队选择
            </small>
            <button className="primary" disabled={deploying && !done} onClick={confirm}>
              <LockKeyhole size={16} />
              {deploying ? (final ? '锁定落点并出发' : '锁定本队落点') : '锁定本队阵容'}
              <ArrowRight size={16} />
            </button>
          </div>
        </aside>
      </div>
    </section>
  )
}
