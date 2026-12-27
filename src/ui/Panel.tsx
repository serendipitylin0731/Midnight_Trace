import { TurnDetails } from './TurnDetails'
import { Departures, noteForMove } from './Departures'
import { needsStamp } from '../game/operations'
import { SkillBar } from './Loadout'
import { score, onBoard } from '../game/score'
import { useState } from 'react'
import {
  ChevronRight,
  Radar,
  MapPin,
  Dices,
  ArrowRight,
  Activity,
  Layers2,
  CircleHelp,
  ArrowUpRight,
  Target,
  ArrowLeftRight,
  Pause,
  Play,
  Plus,
  Zap,
  ShieldCheck,
  EyeOff,
  Eye,
  X,
  MapPinned,
} from 'lucide-react'
import type { Player, GameState, Move, CardId, GameLog } from '../game/types'
import { lineName } from '../maps/catalog'
import { cards } from '../game/cards'
import { roles } from '../game/roles'
import { cardBlock, visibleClues, probeRadius, canUseCard, visiblePlayers } from '../game/engine'
import { Dialog, ItemArt, items, Face, teamName, Lines, LogList, UnitName } from './shared'

interface Props {
  s: GameState
  player: Player
  human: boolean
  moves: Move[]
  chosen: Move | null
  entries: GameLog[]
  confirm: (m: Move) => void
  select: (m: Move | null) => void
  throwDie: () => void
  show: (tab: string) => void
  rolling: boolean
  card: (id: CardId) => void
  scan: () => void
  cast: () => void
  watch: boolean
  speed: number
  faster: () => void
  paused: boolean
  toggle: () => void
}

export function Panel({
  s,
  player: p,
  human,
  moves,
  chosen,
  entries,
  confirm,
  select,
  throwDie,
  show,
  rolling,
  card,
  scan,
  cast,
  watch,
  paused,
  speed,
  faster,
  toggle,
}: Props) {
  const role = roles[p.role],
    active = s.players[s.turn],
    escape = p.side === 'runner',
    end = s.phase === 'end'
  const [detail, setDetail] = useState<CardId | null>(null)
  const [all, setAll] = useState(false)
  const [bill, showBill] = useState(false)
  const isMove = human && s.phase === 'move'
  const seen = visiblePlayers(s, escape ? 'hunter' : 'runner').some((u) => u.id === p.id)
  const vision = seen ? '位置已公开' : p.hidden ? '隐身中' : '位置隐蔽'
  const result = score(s)
  const clues = visibleClues(s, p.side)
  const myClues = clues.filter((c) => c.hunterId === p.id)
  const dice = escape ? s.settings.runnerDie : s.settings.hunterDie
  const reasons = human && detail ? cardBlock(s, detail) : '等待你的回合'
  return (
    <aside className={'panel ' + p.side}>
      <section className="identity">
        <div className="hero-pattern" />
        <Face id={p.role} className="hero-img" />
        <div className="hero-content">
          <span className="turn-caption">
            <i />
            {end ? '对局结束' : watch ? 'AI 观战' : human ? '你的回合' : '等待行动'}
          </span>
          <div className="role-title">
            <h1>{role.name}</h1>
            <span>{teamName[p.side]}</span>
          </div>
          <div className="location">
            <MapPin size={16} />
            {p.captured ? '已被抓获' : p.escaped ? '已撤离' : p.station}
            {onBoard(p) && <Lines name={p.station} state={s} active={p.line} />}
          </div>
        </div>
      </section>
      <div className="skill-row">
        <button onClick={() => show('player:' + p.id)}>
          <Zap size={15} fill="currentColor" />
          {role.skill}
          <CircleHelp size={13} />
        </button>
        <button onClick={() => show('guide')}>
          {p.shield && <ShieldCheck size={14} />}
          {seen ? <Eye size={15} /> : <EyeOff size={15} />}
          {!onBoard(p) ? '已离场' : vision}
        </button>
      </div>
      <div className="panel-inner">
        <section className="action">
          {!s.pending && !end && onBoard(p) && <SkillBar s={s} p={p} human={human} cast={cast} />}
          {!escape && isMove ? (
            <div className="probe-control">
              {!s.probed ? (
                <button className="probe" onClick={scan}>
                  <Radar size={18} />
                  主动探测 <small>{probeRadius(s)} 站内精确 · 免费</small>
                </button>
              ) : (
                myClues.map((c) => (
                  <div key={c.runnerId}>
                    <Radar size={15} />
                    {roles[s.players.find((o) => o.id === c.runnerId)!.role].name}　
                    {c.station ? '锁定 · ' + c.station : c.direction + '方 · ' + (c.band ?? '距离未知')}
                  </div>
                ))
              )}
              {s.probed && (
                <button className="open-intel" onClick={() => show('intel')}>
                  查看共享线索与候选站 <ChevronRight size={15} />
                </button>
              )}
            </div>
          ) : (
            <button className="mission" onClick={() => show('destinations')}>
              <Target size={17} />
              <b>目标</b>
              撤离 {result.escaped}/{result.total} ·{' '}
              {escape
                ? needsStamp(s, p)
                  ? '先经过验票站'
                  : (p.ticket ? '已验票 · ' : '') + result.majority + ' 人获胜'
                : '阻止多数人撤离'}
              <ChevronRight size={15} />
            </button>
          )}
          {end ? (
            <button className="primary big" onClick={() => show('end')}>
              查看对局结算
            </button>
          ) : human ? (
            isMove ? (
              <div className="picked">
                <button
                  className="roll-stats row"
                  onClick={() => showBill(true)}
                  aria-label={'骰面 ' + s.die + ' 点，可用 ' + s.points + ' 点，查看行动明细'}
                  title="查看行动点、换乘与状态"
                >
                  <span>
                    <Dices size={19} />
                    <i>骰面</i>
                    {s.die} 点
                  </span>
                  <span>
                    可用 <b>{s.points}</b> 点
                  </span>
                  <span className="bill-link">
                    明细 <ChevronRight size={14} />
                  </span>
                </button>
                {chosen ? (
                  <>
                    {chosen.via && (
                      <div className="via-badge">
                        <MapPinned size={14} />
                        途经 {chosen.via}
                      </div>
                    )}
                    {!!noteForMove(s, p, chosen).length && (
                      <div className="move-tags">
                        {noteForMove(s, p, chosen).map((tag) => (
                          <span className={tag.startsWith('预警') ? 'danger-notice' : ''} key={tag}>
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                    <button className="primary go" onClick={() => confirm(chosen)}>
                      {!escape && !s.probed
                        ? '先探测，再确认路线'
                        : chosen.path.length
                          ? '前往 ' + chosen.to
                          : chosen.line === p.line
                            ? chosen.deposit
                              ? '待命并预付换乘'
                              : '原地待命'
                            : '换乘 ' + lineName(chosen.line!, s.map)}
                      <ArrowRight size={18} />
                    </button>
                    {chosen.legs.length > 1 && (
                      <div className="leg-summary">
                        {chosen.legs.map((l, i) => (
                          <div key={i}>
                            <i
                              className="lineNo"
                              style={{ background: s.map.lines.find((a) => a.id === l.line)?.color }}
                            >
                              {l.line}
                            </i>{' '}
                            {l.from} → {l.to}{' '}
                            <span>
                              {l.transfer ? '换 ' + l.transfer + ' + ' : ''}乘 {l.ride}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    <button className="small-tip" onClick={() => select(null)}>
                      {chosen.deposit ? (
                        '预付后共 ' + ((p.prepaid ?? 0) + chosen.deposit) + ' 点 · 仅抵本站起步换线'
                      ) : (
                        <>
                          {chosen.path.length ? chosen.path.length + ' 站 · ' : ''}
                          换乘 {chosen.transfer} 点 · 共 {chosen.cost} 点 · 余 {s.points - chosen.cost} 点
                        </>
                      )}{' '}
                      <X size={13} />
                    </button>
                  </>
                ) : (
                  <div className="action-options">
                    <button onClick={() => setAll(true)}>
                      <MapPinned size={15} />
                      可选路线 ({moves.length - 1})
                    </button>
                    <button onClick={() => select(moves[0])}>
                      {moves[0]?.deposit ? '待命预付 ' + moves[0].deposit + ' 点' : '原地待命'}
                    </button>
                  </div>
                )}
              </div>
            ) : s.pending ? (
              <button className="primary big" onClick={() => show('event')}>
                处理{s.pending.name}
                <ChevronRight size={18} />
              </button>
            ) : (
              <button
                className={'primary big' + (rolling ? ' rolling' : '')}
                disabled={rolling}
                onClick={throwDie}
              >
                <Dices strokeWidth={2.35} size={28} />
                {rolling ? '掷骰中…' : '掷骰子'}
                <kbd>空格</kbd>
              </button>
            )
          ) : (
            <div className="ai-turn">
              <span className="pulse-dot" /> <UnitName player={active} /> {paused ? '已暂停' : '正在行动…'}
              <button
                className="speed-control"
                title="切换电脑行动倍速"
                aria-label={'电脑行动速度 ' + speed + ' 倍'}
                onClick={faster}
              >
                {speed}×
              </button>
              <button aria-label={paused ? '继续' : '暂停'} onClick={toggle}>
                {paused ? <Play size={16} /> : <Pause size={16} />}
              </button>
            </div>
          )}
          {!s.pending && !end && (!isMove || !chosen) && (
            <div className="action-tip">
              {human && !!p.prepaid
                ? '本站已预付 ' + p.prepaid + ' 点 · 起步换线可抵扣'
                : isMove && moves[0]?.deposit
                  ? '点数不够走长通道时，可原地预付换乘'
                  : isMove
                    ? escape
                      ? '点选亮站，红色虚圈为追方基础可达范围'
                      : '在地图上选择高亮站点，或使用道具'
                    : human
                      ? '掷出 1–' +
                        dice +
                        ' 点，途中可以换线' +
                        (p.bonus ? '（' + (p.bonus > 0 ? '+' : '') + p.bonus + ' 点）' : '')
                      : !onBoard(p)
                        ? '等待队友完成行动'
                        : '轮流探测' + ' · ' + teamName[active.side] + '行动中'}
            </div>
          )}
        </section>
        <section className="inventory">
          <div className="section-head">
            <Layers2 size={18} />
            <h3>{watch ? '角色道具' : '我的道具'}</h3>
            <span className="count">{p.hand.length} / 3</span>
            <small>{human && s.usedCard ? '本次已使用' : '每次限用 1 张'}</small>
          </div>
          <div className="hand">
            {[0, 1, 2].map((i) => {
              const id = p.hand[i]
              return id ? (
                <button
                  key={i}
                  style={{ '--item': items[id][1] } as React.CSSProperties}
                  className={'item' + (human && canUseCard(s, id) ? ' ready' : '')}
                  onClick={() => setDetail(id)}
                >
                  <ItemArt id={id} />
                  <strong>{cards[id].name}</strong>
                </button>
              ) : (
                <div className="empty-item" key={i}>
                  <Plus size={21} />
                  <span>空卡槽</span>
                </div>
              )
            })}
          </div>
        </section>
        <section className="log">
          <div className="section-head">
            <Activity size={18} />
            <h3>对局动态</h3>
            <button className="link-btn" onClick={() => show('log')}>
              全部 <ArrowUpRight size={14} />
            </button>
          </div>
          <LogList entries={entries.slice(-9)} state={s} />
        </section>
        <button className="vision-bar" onClick={() => show(escape ? 'guide' : 'intel')}>
          <ArrowLeftRight size={15} />
          轮流探测
          <span>{escape ? '追方每人每轮 1 次' : '已共享 ' + clues.length + ' 条线索'}</span>
        </button>
      </div>
      {bill && isMove && <TurnDetails s={s} id={p.id} close={() => showBill(false)} />}
      {detail && (
        <Dialog title={cards[detail].name} close={() => setDetail(null)}>
          <div className="item-detail">
            <ItemArt id={detail} />
            <p>{cards[detail].desc}</p>
            <button
              className="primary"
              disabled={!human || !canUseCard(s, detail)}
              onClick={() => {
                card(detail)
                setDetail(null)
              }}
            >
              {human && canUseCard(s, detail) ? '使用道具' : reasons}
            </button>
          </div>
        </Dialog>
      )}
      {all && (
        <Departures
          s={s}
          p={p}
          moves={moves}
          choose={(m) => {
            select(m)
            setAll(false)
          }}
          close={() => setAll(false)}
        />
      )}
    </aside>
  )
}
