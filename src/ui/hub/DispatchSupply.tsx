import { useState } from 'react'
import { Check } from 'lucide-react'
import { roles } from '../../game/roles'
import { Dialog, Face } from '../shared'
import { sound } from '../sfx'
import type { HubState } from './Kit'
import { MaterialIcon } from './Resources'
import { SupplyArt } from './SupplyArt'
import { dispatchOffers } from './heroes'
import { materialById, stockEntries, type Supplies } from './materials'
import { stockOf, type SupplyId } from './store'
import './dispatchSupply.css'

function supplies(goods: Supplies) {
  const lines: { id: SupplyId; name: string; amount: number }[] = stockEntries(goods.stock).map(
    ([id, amount]) => ({ id, amount, name: materialById[id].name }),
  )
  if (goods.manuals) lines.push({ id: 'manuals', amount: goods.manuals, name: '训练手册' })
  if (goods.chips) lines.push({ id: 'chips', amount: goods.chips, name: '进阶芯片' })
  return lines
}

interface Props {
  hub: HubState
  id: string
  copies: number
  close: () => void
}

export function DispatchSupply({ hub, id, copies, close }: Props) {
  const [choice, select] = useState<string>()
  const offers = dispatchOffers(id)
  const selected = offers.find((offer) => offer.key === choice)
  function confirm() {
    if (!selected) return
    const { award } = hub.apply({ type: 'dispatchSupply', id, key: selected.key, previous: copies })
    close()
    if (award) sound('card', hub.soundOn)
    else hub.note('同名卡数量已变化，请重新选择')
  }
  return (
    <Dialog
      title="特员调货"
      wide
      close={close}
      actions={
        <span className="dispatch-holder">
          <Face id={id} />
          {roles[id].name}同名卡 <b>×{copies}</b>
        </span>
      }
    >
      <div className="dispatch-supply" data-operator={id}>
        <div className="dispatch-options" role="group" aria-label="选择一份补给">
          {offers.map((offer) => (
            <button
              key={offer.key}
              data-dispatch={offer.key}
              aria-pressed={choice === offer.key}
              title={offer.name}
              onClick={() => select(offer.key)}
            >
              {supplies(offer.goods).map((line) => (
                <span className="dispatch-line" key={line.id}>
                  {line.id === 'chips' || line.id === 'manuals' ? (
                    <SupplyArt kind={line.id} />
                  ) : (
                    <MaterialIcon id={line.id} />
                  )}
                  <strong>
                    {line.name} <b>+{line.amount}</b>
                  </strong>
                  <small>持有 {stockOf(hub.profile.heroes, line.id)}</small>
                </span>
              ))}
              {choice === offer.key && <Check aria-hidden />}
            </button>
          ))}
        </div>
        <div className="dispatch-checkout">
          <div className="dispatch-summary" aria-live="polite">
            <strong>
              {selected
                ? '获得 ' +
                  supplies(selected.goods)
                    .map((line) => line.name + ' ×' + line.amount)
                    .join('、')
                : '请选择一份补给'}
            </strong>
            <span>
              消耗 1 张{roles[id].name}同名卡，调货后剩余 {copies - 1} 张
            </span>
          </div>
          <button className="signal-btn dispatch-confirm" disabled={!selected} onClick={confirm}>
            确认调货
          </button>
        </div>
      </div>
    </Dialog>
  )
}
