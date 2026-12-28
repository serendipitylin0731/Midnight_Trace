import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Check, ChevronDown, ChevronsRight, Star } from 'lucide-react'
import { Dialog, Face } from '../shared'
import { useDialogOpen } from '../dialogs'
import { Preview } from './Kit'
import { byId } from './collection'
import { taskSupplies } from './progress'
import type { Award, RewardItem } from './rewards'
import { Coin, MaterialIcon } from './Resources'
import type { Material } from './materials'
import './rewards.css'

// Keep the two ticket colours and the direction of their printed markings
// consistent with the wallet. These icons stay sharp on tiny touch screens.
function Emblem({ item }: { item: RewardItem }) {
  if (item.kind === 'coins') return <Coin />
  if (item.kind === 'material') return <MaterialIcon id={item.id as Material} />
  if (item.kind === 'hero') return <Face id={item.id!} />
  if (item.kind === 'item') return <Preview art={byId[item.id!]} />
  return (
    <svg viewBox="0 0 84 72" className="reward-glyph" fill="none" aria-hidden="true">
      {item.kind === 'xp' ? (
        <g>
          <path d="M42 3 70 19V52L42 69 14 52V19Z" fill="var(--low)" stroke="currentColor" strokeWidth="2" />
          <path d="M42 9 65 22V48L42 62 19 48V22Z" fill="currentColor" />
          <path d="M19 22 42 9 65 22 19 42Z" fill="white" opacity=".32" />
          <path d="M42 15 46 22 54 23 48 29 50 37 42 33 34 37 36 29 30 23 38 22Z" fill="var(--low)" />
          <text
            x="42"
            y="51"
            textAnchor="middle"
            fontFamily="Arial"
            fontStyle="italic"
            fontSize="17"
            fontWeight="1000"
            fill="var(--low)"
          >
            XP
          </text>
        </g>
      ) : item.kind === 'chips' ? (
        <g stroke="currentColor">
          <path
            d="M16 28 35 10M10 37 39 10M10 46 45 10M65 28 47 10M72 37 45 10M72 46 39 10"
            strokeWidth="3"
            transform="translate(0 4)"
            opacity=".55"
          />
          <path d="M10 36 42 17 74 36V46L42 65 10 46Z" fill="var(--low)" strokeWidth="2" />
          <path d="M10 36 42 55 74 36M42 55V65" strokeWidth="2" />
          <path d="M42 6 65 19V39L42 52 19 39V19Z" fill="var(--low)" strokeWidth="2" />
          <path d="M19 19 42 6 65 19 42 33Z" fill="#faf6ff" />
          <path d="M19 19 42 33V52L19 39Z" fill="currentColor" />
          <path d="M42 12 55 19 42 27 29 19Z" fill="currentColor" stroke="var(--low)" />
          <path d="M48 35 59 29M48 41 59 35" strokeWidth="3" />
        </g>
      ) : item.kind === 'manuals' ? (
        <g transform="rotate(12,42,36)">
          <path
            d="M17 16 50 4 67 13V61L32 69 17 61Z"
            fill="var(--low)"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path d="M21 16 50 7 62 12 33 21Z" fill="#e6fcff" />
          <path d="M31 19 67 10V59L31 68Z" fill="currentColor" />
          <path d="M35 23 63 16V40L35 47Z" fill="var(--low)" />
          <path
            d="M39 32 46 30V38L51 37V27L59 25M38 55 59 50M38 60 52 57"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path d="M23 27V49M36 52 59 47M36 58 52 54" stroke="var(--low)" strokeWidth="2.4" />
          <path d="M22 25V49" stroke="currentColor" strokeWidth="2" />
        </g>
      ) : (
        <g transform="rotate(-17,42,36)">
          <path
            d="M7 18H77V32Q66 39 77 46V58H7V45Q18 39 7 32Z"
            fill="var(--low)"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M7 13H77V27Q66 34 77 41V53H7V41Q18 34 7 27Z"
            fill="currentColor"
            stroke="#fff"
            strokeOpacity=".65"
            strokeWidth="1.5"
          />
          <path d="M8 14H56L15 40 12 29 8 26Z" fill="#fff" opacity=".32" />
          <path d="M57 14V53" stroke="var(--low)" strokeDasharray="3 3" strokeWidth="2" />
          <path d="M62 20H72M62 24H72M62 45H72" stroke="var(--low)" strokeWidth="2" />
          {item.kind === 'tickets' ? (
            <path d="M24 34 31 41 45 25" stroke="var(--low)" strokeWidth="5" />
          ) : (
            <path d="M20 24H28L36 33 28 42H20L28 33ZM33 24H41L49 33 41 42H33L41 33Z" fill="var(--low)" />
          )}
        </g>
      )}
    </svg>
  )
}

interface Props {
  award: Award
  close: () => void
  confirm?: string
  saved?: boolean
}

export function RewardDialog({ award, close, confirm = '确认', saved = true }: Props) {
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
              <b>+{item.amount}</b>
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
                    {value.tickets > 0 && '招募券 ×' + value.tickets + '　'}行程币 ×{q.coins}　手册 ×
                    {value.manuals}　经验 +{q.xp}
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
        <button ref={button} className="primary" onClick={close}>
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
