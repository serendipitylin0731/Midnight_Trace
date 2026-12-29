import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Check, ChevronDown, ChevronsRight, Star } from 'lucide-react'
import { Dialog, Face } from '../shared'
import { useDialogOpen } from '../dialogs'
import { Preview } from './Kit'
import { byId } from './collection'
import { taskSupplies } from './progress'
import type { Award, RewardItem } from './rewards'
import { Coin, MaterialIcon, TicketIcon, VoucherIcon } from './Resources'
import type { Material } from './materials'
import { SupplyArt } from './SupplyArt'
import { currencies } from './store'
import './rewards.css'

function Emblem({ item }: { item: RewardItem }) {
  if (item.kind === 'tickets') return <TicketIcon />
  if (item.kind === 'vouchers') return <VoucherIcon />
  if (item.kind === 'coins') return <Coin />
  if (item.kind === 'material') return <MaterialIcon id={item.id as Material} />
  if (item.kind === 'hero' || item.kind === 'bond') return <Face id={item.id!} />
  if (item.kind === 'item') return <Preview art={byId[item.id!]} />
  return <SupplyArt kind={item.kind} />
}

interface Props {
  award: Award
  close: () => void
  confirm?: string
  advance?: () => void
  saved?: boolean
}

export function RewardDialog({ award, close, advance, confirm = '确认', saved = true }: Props) {
  const button = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => button.current?.focus({ preventScroll: true }))
    return () => cancelAnimationFrame(frame)
  }, [award])
  return (
    <Dialog title={award.title} close={close} wide>
      <div className="reward-body scroll-inner">
        <div className="reward-source">
          <Star size={14} />
          {award.source}
        </div>
        <ul className="rewards">
          {award.items.map((item, i) => (
            <li
              data-reward={item.kind}
              key={item.kind + (item.id ?? '')}
              style={{ '--delay': i } as CSSProperties}
            >
              <span className="reward-mark" aria-hidden="true">
                <Emblem item={item} />
              </span>
              <strong>{item.name}</strong>
              <b>{item.kind === 'bond' ? '永久激活' : '+' + item.amount}</b>
              <small>{item.detail ?? (item.kind === 'xp' ? '累计 ' : '持有 ') + item.total}</small>
            </li>
          ))}
        </ul>
        {!!award.details.length && (
          <div className="reward-extras">
            {award.details.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>
        )}
        {award.tasks && award.tasks.length > 1 && (
          <details
            className="reward-tasks"
            onToggle={(e) => {
              if (e.currentTarget.open) e.currentTarget.scrollIntoView({ block: 'nearest' })
            }}
          >
            <summary>
              任务明细 · {award.tasks.length} 项 <ChevronDown size={16} />
            </summary>
            {award.tasks.map((q) => {
              const value = taskSupplies(q)
              return (
                <div key={q.id}>
                  <b>{q.name}</b>
                  <span>
                    {q.cosmetic &&
                      award.items.some((item) => item.id === q.cosmetic) &&
                      byId[q.cosmetic].name + '　'}
                    {value.tickets > 0 && currencies.tickets + ' ×' + value.tickets + '　'}
                    {currencies.coins} ×{value.coins}　手册 ×{value.manuals}　经验 +{q.xp}
                  </span>
                </div>
              )
            })}
          </details>
        )}
      </div>
      <div className="dialog-foot reward-actions">
        <span>
          <Check size={17} />
          {saved ? '已到账' : '已到账 · 仅本次打开有效'}
        </span>
        <button ref={button} className="primary" onClick={advance ?? close}>
          {confirm}
          <ChevronsRight size={17} />
        </button>
      </div>
    </Dialog>
  )
}

// Rollover can occur while the player is in another dialog. Let that user
// interaction finish, then open once and retain focus until dismissal.
export function LobbyAward(props: Props) {
  const busy = useDialogOpen()
  const [show, setShow] = useState(false)
  useLayoutEffect(() => {
    if (!busy) setShow(true)
  }, [busy])
  return show ? <RewardDialog {...props} /> : null
}
