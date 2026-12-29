import { useState } from 'react'
import { TicketCheck } from 'lucide-react'
import { meetingRule, needsStamp, needsMeeting, availableMeetings } from '../game/operations'
import { ArrowRight, MapPin } from 'lucide-react'
import type { GameState, Player } from '../game/types'
import { suggestions } from './advice'
import { Dialog, ExitIcon } from './shared'
import { lineName } from '../maps/catalog'
import { PersonalCommission } from './Commissions'
import type { Footage } from './review'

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
  const [area, setArea] = useState(
    needsStamp(s, p)
      ? '验票站'
      : needsMeeting(s, p) || (s.meetings.length > 0 && p.side === 'hunter')
        ? '联络站'
        : '撤离点',
  )
  const tickets = area === '验票站',
    meeting = area === '联络站'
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
        {collected && (
          <PersonalCommission s={s} p={p} history={history} tickets={collected} choose={choose} />
        )}
        <div className="segments">
          {[
            ...(s.ops.checkpoints.length ? ['验票站'] : []),
            ...(s.meetings.length ? ['联络站'] : []),
            '撤离点',
          ].map((n) => (
            <button key={n} className={area === n ? 'on' : ''} onClick={() => setArea(n)}>
              {n}
            </button>
          ))}
        </div>
        <p className="note">
          {p.side === 'hunter'
            ? meetingRule(s) + '每个人的完成情况保密。'
            : (p.visits.length ? '已联络 ' + p.visits.join('、') + '。' : '') +
              (needsMeeting(s, p)
                ? meetingRule(s) + '路过无效。' + (meeting ? '已筛选可完成联络的站点。' : '出口仅供预览。')
                : s.meetings.length
                  ? '联络已完成。'
                  : '本局无需联络。') +
              (needsStamp(s, p) ? '还需途经一处验票站。' : '')}
        </p>
        <div className="row origin">
          <MapPin size={16} />从 {p.station} 出发，共 {list.length} 个{area}
        </div>
        <p className="note">
          {p.side === 'runner' ? '优先绕开巡轨署，无法绕行的路线排在最后。' : '途经已知目标时会提前停下。'}
          {needsStamp(s, p) && area === '撤离点' && '撤离费用包含验票路程。'}按基础费用估算，不计临时效果。
          {!!p.prepaid && '起步换线已计入本站预付。'}
        </p>
        <div className="destinations">
          {list.map(({ to: name, trip, blocked, avoided, stamp, contact }) => {
            return (
              <button key={name} disabled={!trip || p.captured || p.escaped} onClick={() => choose(name)}>
                {meeting ? (
                  <b style={{ color: '#62dcff', fontSize: 20 }}>◆</b>
                ) : tickets ? (
                  <TicketCheck className="stamp-ticket" size={20} />
                ) : (
                  <ExitIcon size={20} />
                )}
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
