import { useState } from 'react'
import { TicketCheck } from 'lucide-react'
import { needsStamp } from '../game/operations'
import { ArrowRight, MapPin } from 'lucide-react'
import type { GameState, Player } from '../game/types'
import { destinations } from '../game/planner'
import { Dialog, ExitIcon } from './shared'
import { lineName } from '../maps/catalog'
import { visiblePlayers } from '../game/engine'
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
  const other = visiblePlayers(s, p.side).filter((a) => a.side !== p.side)
  const [tickets, setTickets] = useState(needsStamp(s, p))
  const targets = tickets ? s.ops.checkpoints : s.exits
  const list = destinations(s.map, p.station, p.line, targets, s.settings.transfer)
  return (
    <Dialog title="撤离路线" close={close}>
      <div className="scroll-inner">
        {collected && (
          <PersonalCommission s={s} p={p} history={history} tickets={collected} choose={choose} />
        )}
        {!!s.ops.checkpoints.length && (
          <>
            <div className="segments">
              <button className={tickets ? 'on' : ''} onClick={() => setTickets(true)}>
                验票站
              </button>
              <button className={tickets ? '' : 'on'} onClick={() => setTickets(false)}>
                撤离点
              </button>
            </div>
            <p>
              {p.side === 'hunter'
                ? '逃方的验票进度保密。'
                : p.ticket
                  ? '你已验票，可以撤离。'
                  : '你还需要经过任一验票站。'}
            </p>
          </>
        )}
        <div className="row origin">
          <MapPin size={16} />从 {p.station} 出发，共 {list.length} 个{tickets ? '验票站' : '撤离点'}
        </div>
        <p className="note">
          按基础行动点排序，未计入阻挡、当轮事件、道具和技能。选择一条路线可将它标在地图上。
        </p>
        <div className="destinations">
          {list.map(({ to: name, trip }) => {
            const risk = other.find((o) => trip?.stops.includes(o.station))
            return (
              <button key={name} disabled={!trip || p.captured || p.escaped} onClick={() => choose(name)}>
                {tickets ? <TicketCheck className="stamp-ticket" size={20} /> : <ExitIcon size={20} />}
                <span>
                  <b>{name}</b>
                  {s.ops.shift?.closing.includes(name) && <em> · 第 {s.ops.shift.round} 轮关闭</em>}
                  <small>
                    {trip ? trip.legs.map((leg) => lineName(leg.line, s.map)).join(' → ') : '当前位置'}
                    {risk && <em> · {risk.station} 有对手</em>}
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
