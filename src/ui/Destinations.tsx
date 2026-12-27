import { ArrowRight, MapPin } from 'lucide-react'
import type { GameState, Player } from '../game/types'
import { destinations } from '../game/planner'
import { Dialog, ExitIcon } from './shared'
import { lineName } from '../maps/catalog'
import { visiblePlayers } from '../game/engine'

export function Destinations({
  state: s,
  p,
  close,
  choose,
}: {
  state: GameState
  p: Player
  close: () => void
  choose: (name: string) => void
}) {
  const other = visiblePlayers(s, p.side).filter((a) => a.side !== p.side)
  const list = destinations(s.map, p.station, p.line, s.exits, s.settings.transfer)
  return (
    <Dialog title="撤离路线" close={close}>
      <div className="scroll-inner">
        <div className="row origin">
          <MapPin size={16} />从 {p.station} 出发，共 {list.length} 个撤离点
        </div>
        <p className="note">按基础行动点排序，未计入对手、道具和技能。选择一条路线可将它标在地图上。</p>
        <div className="destinations">
          {list.map(({ to: name, trip }) => {
            const risk = other.find((o) => trip?.stops.includes(o.station))
            return (
              <button key={name} disabled={!trip || p.captured || p.escaped} onClick={() => choose(name)}>
                <ExitIcon size={20} />
                <span>
                  <b>{name}</b>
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
