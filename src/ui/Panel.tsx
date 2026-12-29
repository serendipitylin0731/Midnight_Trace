import type { Computer } from './computer'
import type { Collectible } from './hub/collection'
import { dieStyle } from './Feedback'
import { reachLabel } from '../game/sight'
import { price, scanActionCost, scanBlock } from '../game/intel'
import { sightSummary, TurnDetails } from './TurnDetails'
import { FactionMark } from './Look'
import { Departures, noteForMove } from './Departures'
import { meetingGoal } from '../game/operations'
import { nextRoute, RouteIcon, routeColors } from './RouteIcon'
import { SkillBar } from './Loadout'
import { score, onBoard } from '../game/score'
import { useState, useEffect, type CSSProperties } from 'react'
import './actionBar.css'
import { phoneViewport } from './phone'
import {
  ChevronRight,
  Radar,
  MapPin,
  Dices,
  Trash2,
  ArrowRight,
  Activity,
  Layers2,
  Info,
  ChevronUp,
  TriangleAlert,
  Pause,
  Play,
  Plus,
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
import { cardBlock, canUseCard } from '../game/engine'
import { Dialog, ItemArt, items, Face, teamName, Lines, LogList, UnitName } from './shared'

interface Props {
  computer?: Computer
  trouble?: string
  retry?: () => void
  dieSkin: Collectible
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
  discard?: (id: CardId) => void
  scan: () => void
  cast: () => void
  watch: boolean
  speed: number
  faster: () => void
  paused: boolean
  toggle: () => void
}

export function Panel({
  computer,
  trouble,
  retry,
  dieSkin,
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
  discard,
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
  const [dropping, askDiscard] = useState(false)
  const canDiscard =
    discard && human && active.id === p.id && !rolling && (s.phase === 'move' || s.phase === 'roll')
  const [all, setAll] = useState(false)
  const [itemsOpen, showItems] = useState(false)
  const [skillOpen, showSkill] = useState(false)
  const [bill, showBill] = useState(false)
  useEffect(() => {
    if (chosen || s.pending || end) showItems(false)
  }, [chosen, s.pending, end])
  const isMove = human && s.phase === 'move'
  const { vision, visible, nearby } = sightSummary(s, p)
  const result = score(s)
  const reason = scanBlock(s)
  const dice = escape ? s.settings.runnerDie : s.settings.hunterDie
  const reasons = human && detail ? cardBlock(s, detail) : '等待你的回合'
  const location = p.captured ? '已被抓获' : p.escaped ? '已撤离' : p.station
  const turn = end ? '对局结束' : watch ? 'AI 观战' : human ? '你的回合' : '等待行动'
  const handHint = s.phase === 'roll' ? '掷骰后可用' : '可连续使用'
  const fullSight = reachLabel(p.role, s.map) + ' · ' + nearby + ' 站有信号'
  const objective = nextRoute(s, p)
  const task = !escape
    ? '阻止多数人撤离'
    : objective === 'stamp'
      ? '经过验票站'
      : objective === 'meeting'
        ? '停靠联络 ' + p.visits.length + '/' + meetingGoal(s)
        : '停靠撤离点'
  const tip =
    human && !!p.prepaid
      ? '本站已预付 ' + p.prepaid + ' 点 · 起步换线可抵扣'
      : isMove && moves[0]?.deposit
        ? '点数不够走长通道时，可原地预付换乘'
        : isMove
          ? escape
            ? '点选亮站，红色虚圈为巡轨署基础可达范围'
            : '在地图上选择高亮站点，或使用道具'
          : human
            ? '掷出 1–' +
              dice +
              ' 点，途中可以换线' +
              (p.bonus ? '（' + (p.bonus > 0 ? '+' : '') + p.bonus + ' 点）' : '')
            : !onBoard(p)
              ? '等待队友完成行动'
              : teamName[active.side] + '行动中'
  const tags = chosen ? noteForMove(s, p, chosen) : []
  const caution = tags.find((tag) => tag.startsWith('预警'))
  const route =
    chosen &&
    (chosen.path.length
      ? '前往 ' + chosen.to
      : chosen.line === p.line
        ? chosen.deposit
          ? '待命并预付换乘'
          : '原地待命'
        : '换乘 ' + lineName(chosen.line!, s.map))
  const transfer =
    chosen &&
    (chosen.via
      ? '途经 ' + chosen.via
      : chosen.legs.length > 1
        ? '换乘 ' +
          chosen.legs
            .slice(1)
            .map((leg) => leg.from)
            .join('、')
        : '')
  const cost =
    chosen &&
    (chosen.deposit
      ? '预付后共 ' + ((p.prepaid ?? 0) + chosen.deposit) + ' 点 · 仅抵本站起步换线'
      : chosen.path.length +
        ' 站 · 换乘 ' +
        chosen.transfer +
        ' 点 · 共 ' +
        chosen.cost +
        ' 点 · 余 ' +
        (s.points - chosen.cost) +
        ' 点')
  return (
    <aside className={'panel command-deck ' + p.side} aria-label="对局操作">
      <div className="command-line" data-hand={itemsOpen}>
        <button
          className="seat-profile"
          onClick={() => showSkill(true)}
          aria-label={role.name + ' · 查看技能与当前状态'}
          aria-haspopup="dialog"
          title={location + ' · ' + role.skill + ' · 查看技能、联动与当前效果'}
        >
          <span className="seat-portrait">
            <Face id={p.role} />
            <FactionMark side={p.side} />
          </span>
          <span className="seat-meta">
            <small>
              <i />
              {turn}
              {p.shield ? <ShieldCheck size={14} /> : <span className="seat-passive">{role.skill}</span>}
            </small>
            <strong>
              {role.name}
              <Info size={14} />
            </strong>
            <span>
              <MapPin size={13} />
              <b>{location}</b>
              {onBoard(p) && <Lines state={s} name={p.station} active={p.line} />}
            </span>
          </span>
        </button>
        {phoneViewport ? (
          <div className="quick-panel">
            <button aria-pressed={!itemsOpen} onClick={() => showItems(false)}>
              <Dices />
              行动
            </button>
            <button className="show-hand" aria-pressed={itemsOpen} onClick={() => showItems(true)}>
              <Layers2 />
              道具 {p.hand.length}
            </button>
            <button onClick={() => show('intel')} title={fullSight}>
              {escape && visible ? <Eye /> : <Radar />}情报
              {!escape && nearby > 0 && onBoard(p) && <sup>{nearby}</sup>}
            </button>
            <button onClick={() => show('log')}>
              <Activity />
              动态
            </button>
          </div>
        ) : (
          <div className="seat-comms">
            <button
              className="vision-bar"
              onClick={() => show('intel')}
              title={fullSight}
              aria-label={(escape ? '反侦察' : '扫描与情报') + ' · ' + vision + ' · ' + fullSight}
            >
              {visible ? <Eye /> : <EyeOff />}
              <span>
                <b>
                  {escape ? '反侦察' : '情报'}
                  {!escape && nearby > 0 && onBoard(p) && <em>{nearby} 站</em>}
                </b>
                <small>{vision}</small>
              </span>
              <ChevronRight />
            </button>
            <button className="seat-log" onClick={() => show('log')} aria-label="查看全部对局动态">
              <Activity />
              <span>
                <b>对局动态</b>
                <LogList entries={entries.slice(-1)} state={s} />
              </span>
              <ChevronRight />
            </button>
          </div>
        )}
        <section
          className="inventory"
          aria-label={(watch ? '特员道具' : '我的道具') + ' · ' + p.hand.length + '/3 · ' + handHint}
        >
          <div className="supply-label">
            <Layers2 size={15} />
            {watch ? '特员道具' : '我的道具'} <b>{p.hand.length}/3</b>
            <small>{handHint}</small>
          </div>
          <div className="hand">
            {[0, 1, 2].map((i) => {
              const id = p.hand[i]
              return id ? (
                <button
                  key={i}
                  data-card={id}
                  style={{ '--item': items[id][1] } as React.CSSProperties}
                  className={'item' + (human && canUseCard(s, id) ? ' ready' : '')}
                  aria-label={cards[id].name + ' · ' + handHint}
                  title={cards[id].name + ' · ' + cards[id].desc}
                  onClick={() => {
                    askDiscard(false)
                    setDetail(id)
                  }}
                >
                  <ItemArt id={id} />
                  <strong className={cards[id].name.length > 4 ? 'long-title' : undefined}>
                    {cards[id].name}
                  </strong>
                </button>
              ) : (
                <div className="empty-item" key={i}>
                  <Plus size={18} />
                  <span>空卡槽</span>
                </div>
              )
            })}
          </div>
        </section>
        <SkillBar s={s} p={p} human={human} cast={cast} open={skillOpen} show={showSkill} />
        {!escape && isMove ? (
          <div className="probe-control">
            <button
              className="probe"
              onClick={scan}
              title={
                reason ||
                '消耗 ' + scanActionCost + ' 行动点和至少 ' + price(s, 'focus') + ' 点情报，余点可移动'
              }
            >
              <Radar size={20} />
              <b>{reason ? '扫描记录' : '区域扫描'}</b>
              <small>{reason || scanActionCost + ' 行动点 · 情报 ' + s.intel.energy + '/10'}</small>
            </button>
          </div>
        ) : (
          <button
            className="mission"
            style={{ '--key-color': routeColors[objective] } as CSSProperties}
            onClick={() => show('destinations')}
            title={'目标 · ' + task + ' · 撤离 ' + result.majority + ' 人获胜'}
          >
            <RouteIcon kind={objective} size={24} />
            <b>
              撤离 {result.escaped}/{result.total}
            </b>
            <small>{task}</small>
          </button>
        )}
        <section className="action" aria-label="当前行动">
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
                  title={cost || tip}
                >
                  <span>
                    <i>骰面</i>
                    <strong className="rolled-face" data-skin={dieSkin.id} style={dieStyle(dieSkin)}>
                      {s.die}
                    </strong>
                  </span>
                  <span>
                    可用 <b>{s.points}</b>
                  </span>
                  {chosen && (
                    <span className="fare-used">
                      {chosen.deposit
                        ? '预付 ' + chosen.deposit
                        : '耗 ' + chosen.cost + ' · 余 ' + (s.points - chosen.cost)}
                    </span>
                  )}
                  <span className="bill-link">
                    明细 <ChevronUp size={14} />
                  </span>
                </button>
                {chosen ? (
                  <div className="fare-confirm">
                    <button
                      className="primary go"
                      title={[route, cost, transfer, ...tags].filter(Boolean).join(' · ')}
                      onClick={() => confirm(chosen)}
                    >
                      <span>
                        <b>{route}</b>
                        {(transfer || tags.length > 0) && (
                          <small>
                            {caution && <TriangleAlert size={12} />}
                            {transfer && <span className="leg-summary">{transfer}</span>}
                            <span>{caution ? '预警' : tags.join(' · ')}</span>
                          </small>
                        )}
                      </span>
                      <ArrowRight size={18} />
                    </button>
                    <button
                      className="small-tip"
                      onClick={() => select(null)}
                      title={'取消选择 · ' + cost}
                      aria-label="取消路线选择"
                    >
                      <X size={19} />
                    </button>
                  </div>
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
          ) : trouble ? (
            <div className="ai-turn failed">
              <button className="secondary" onClick={() => computer?.change(false)}>
                改用本地
              </button>
              <button className="primary" onClick={retry}>
                重试
              </button>
            </div>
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
          {!s.pending && !end && !isMove && (
            <div className="action-tip" role="status">
              {trouble
                ? 'DeepSeek · ' + trouble
                : !human && computer
                  ? (computer.remote ? 'DeepSeek · ' : '本地算法 · ') + (paused ? '已暂停' : '规划行动')
                  : tip}
            </div>
          )}
        </section>
      </div>
      {bill && isMove && (
        <TurnDetails s={s} id={p.id} chosen={chosen} hint={tip} close={() => showBill(false)} />
      )}
      {detail && (
        <Dialog title={cards[detail].name} close={() => setDetail(null)}>
          <div className="item-detail">
            <ItemArt id={detail} />
            <p>{cards[detail].desc}</p>
            <small aria-live="polite">{dropping ? '丢弃后无法找回，不消耗行动点。' : handHint}</small>
            <div className="item-actions">
              {canDiscard && (
                <button
                  className="secondary discard-card"
                  data-confirm={dropping}
                  onClick={() => {
                    if (!dropping) return askDiscard(true)
                    discard(detail)
                    askDiscard(false)
                    setDetail(null)
                    if (p.hand.length === 1) showItems(false)
                  }}
                >
                  <Trash2 size={15} />
                  {dropping ? '确认丢弃' : '丢弃'}
                </button>
              )}
              {dropping ? (
                <button className="secondary" onClick={() => askDiscard(false)}>
                  取消
                </button>
              ) : (
                <button
                  className="primary"
                  disabled={!human || !canUseCard(s, detail)}
                  onClick={() => {
                    card(detail)
                    showItems(false)
                    setDetail(null)
                  }}
                >
                  {human && canUseCard(s, detail) ? '使用道具' : reasons}
                </button>
              )}
            </div>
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
