import { useState, type CSSProperties } from 'react'
import { meetingRule, needsStamp, needsMeeting, availableMeetings, meetingGoal } from '../game/operations'
import { ArrowRight, MapPin } from 'lucide-react'
import type { GameState, Player } from '../game/types'
import { suggestions } from './advice'
import { Dialog } from './shared'
import { nextRoute, RouteIcon, routeNames, routeColors, type RouteKind } from './RouteIcon'
import { lineName } from '../maps/catalog'
import { PersonalCommission } from './Commissions'
import type { Footage } from './review'
import { personalRoute } from './actionFacts'

function routeAdvice(s: GameState, p: Player, kind: RouteKind) {
  if (p.side === 'hunter') {
    if (kind === 'stamp') return '夜渡盟经过任意验票站即可领证，你看不到谁已验票。'
    if (kind === 'exit') return '拦截前往出口的夜渡盟特员。每个出口只允许一人撤离。'
    return meetingRule(s) + '每个人的完成情况保密。'
  }
  if (kind === 'stamp') {
    if (p.ticket) return '已验票，不必再次经过。'
    return needsMeeting(s, p)
      ? '验票后可以继续前进，停靠联络站。'
      : '可以在同一次行动中先验票，再到出口撤离。'
  }
  if (kind === 'meeting') {
    const visits = p.visits.length ? '已联络 ' + p.visits.join('、') + '。' : ''
    if (!needsMeeting(s, p)) return visits + '联络已完成。'
    const gap = meetingGoal(s) > 1 ? '两处至少相隔 ' + s.gap + ' 站。' : ''
    return visits + gap + '下方只列出能完成联络的站点。'
  }
  if (needsMeeting(s, p)) return '出口仅供预览。完成联络后才能撤离。'
  if (needsStamp(s, p)) return '可以在前往出口的途中验票。'
  return '选定一站即可在地图上查看路线。'
}

export function Destinations({
  state: s,
  p,
  tickets: collected,
  history,
  close,
  choose,
}: {
  state: GameState
  p: Player
  tickets?: string[]
  history?: Footage
  close: () => void
  choose: (name: string) => void
}) {
  const objective = nextRoute(s, p)
  const progress = personalRoute(s, p)
  const [kind, select] = useState(objective)
  const sections: RouteKind[] = []
  if (s.ops.checkpoints.length) sections.push('stamp')
  if (s.meetings.length) sections.push('meeting')
  sections.push('exit')
  const area = routeNames[kind]
  const tickets = kind === 'stamp',
    meeting = kind === 'meeting'
  const brief =
    objective === 'stamp'
      ? '经过标有绿色车票的车站即可验票，无需停下。'
      : objective === 'meeting'
        ? '还需停靠 ' + (meetingGoal(s) - p.visits.length) + ' 处蓝色菱形联络站。经过不算。'
        : '停在任意金色箭头处即可撤离。每处只能使用一次。'
  const targets = tickets
    ? s.ops.checkpoints
    : meeting
      ? needsMeeting(s, p)
        ? availableMeetings(s, p)
        : s.meetings
      : s.exits
  const list = suggestions(s, p, targets)
  return (
    <Dialog title="撤离路线" close={close}>
      <div className="scroll-inner">
        {progress && (
          <div className="route-progress">
            <strong>
              个人进度 {progress.completed}/{progress.total}
            </strong>
            {progress.steps.map((step) => (
              <span key={step.name} data-done={step.done}>
                {step.done ? '✓ ' : '○ '}
                {step.name}
              </span>
            ))}
          </div>
        )}
        {p.side === 'runner' && !p.escaped && !p.captured && (
          <div className="route-brief">
            <RouteIcon kind={objective} size={23} />
            <b>下一步　{brief}</b>
          </div>
        )}
        <div className="segments route-tabs">
          {sections.map((key) => (
            <button
              key={key}
              className={kind === key ? 'on' : ''}
              style={{ '--route-color': routeColors[key] } as CSSProperties}
              aria-pressed={kind === key}
              onClick={() => select(key)}
            >
              <RouteIcon kind={key} />
              {routeNames[key]}
            </button>
          ))}
        </div>
        <p className="note">{routeAdvice(s, p, kind)}</p>
        {collected && (
          <PersonalCommission s={s} p={p} history={history} tickets={collected} choose={choose} />
        )}
        <div className="row origin">
          <MapPin size={16} />从 {p.station} 出发，共 {list.length} 个{area}
        </div>
        <p className="note">
          {p.side === 'runner' ? '优先绕开巡轨署，无法绕行的路线排在最后。' : '途经已知目标时会提前停下。'}
          {needsStamp(s, p) && kind === 'exit' && '撤离费用包含验票路程。'}按基础费用估算，不计临时效果。
          {!!p.prepaid && '起步换线已计入本站预付。'}
        </p>
        <div className="destinations">
          {list.map(({ to: name, trip, blocked, avoided, stamp, contact }) => {
            return (
              <button key={name} disabled={!trip || p.captured || p.escaped} onClick={() => choose(name)}>
                <RouteIcon kind={kind} size={22} />
                <span>
                  <b>{name}</b>
                  {s.ops.shift?.closing.includes(name) && <em> · 第 {s.ops.shift.round} 轮关闭</em>}
                  <small>
                    {trip ? trip.legs.map((leg) => lineName(leg.line, s.map)).join(' → ') : '当前位置'}
                    {!tickets && stamp && <span className="via-route"> · 经{stamp}验票</span>}
                    {avoided && <span className="via-route"> · 绕开{avoided}</span>}
                    {blocked && <em> · {blocked}封锁中</em>}
                    {contact && <em> · {contact}有已知目标</em>}
                  </small>
                </span>
                <strong>{trip ? trip.cost + ' 点' : ''}</strong>
                <ArrowRight size={15} />
              </button>
            )
          })}
        </div>
      </div>
    </Dialog>
  )
}
