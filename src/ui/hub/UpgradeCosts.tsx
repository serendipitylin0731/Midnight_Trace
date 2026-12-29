import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { dailyRepeatLimit } from './campaign'
import { stockEntries, type Material, type Supplies } from './materials'
import type { Profile } from './progress'
import { Coin } from './Resources'
import { SupplyArt } from './SupplyArt'
import { itemInfo, storySources, fieldSources, type UpgradeItem } from './supplySources'
import './upgradeCosts.css'

type Inspect = (id: Material) => void
interface Cost {
  id: UpgradeItem
  have: number
  need: number
}
function art(id: UpgradeItem) {
  return id === 'coins' ? <Coin /> : <SupplyArt kind={id} />
}

export function StageSources({ id, profile }: { id: UpgradeItem; profile: Profile }) {
  const { first, best } = storySources(id, profile.story)
  const left = dailyRepeatLimit - (profile.day.replayDrops ?? 0)
  return (
    <div className="stage-sources">
      {best.length > 0 && (
        <>
          <div className="source-heading">
            <b>主线 · 重玩通关</b>
            {id !== 'coins' && (
              <small data-capped={!left}>
                {left ? '今日剩余 ' + left + ' / ' + dailyRepeatLimit : '今日已达上限'}
              </small>
            )}
          </div>
          <div className="source-list">
            {best.map(({ code, status, repeat }) => (
              <span key={code}>
                <b>{code}</b>
                <strong>{id === 'coins' ? '×' + repeat : repeat + '%'}</strong>
                <small>{status === '已通关' ? '可重玩' : status === '可挑战' ? '待首通' : status}</small>
              </span>
            ))}
          </div>
        </>
      )}
      {first && (
        <div className="first-source">
          首通必得　{first.code} <b>×{first.amount}</b>
          <small>{first.status}</small>
        </div>
      )}
      {!best.length && !first && <div className="first-source">主线首通奖励已领完</div>}
    </div>
  )
}

function ItemDetails({ item, profile, inspect }: { item: Cost; profile: Profile; inspect?: Inspect }) {
  const { id, have, need } = item
  const { name, detail } = itemInfo(id)
  const field = fieldSources(id, profile.day.stats.openGames)
  return (
    <>
      <div className="cost-title">
        {art(id)}
        <div>
          <strong>{name}</strong>
          <small>{detail}</small>
        </div>
      </div>
      <div className="cost-have">
        持有 {have}　/　需要 {need}
        <b data-short={have < need}>{have < need ? '还缺 ' + (need - have) : '已备齐'}</b>
      </div>
      <StageSources id={id} profile={profile} />
      <div className="source-heading">
        <b>{field.title}</b>
      </div>
      {field.note ? (
        <div className="cost-note">{field.note}</div>
      ) : (
        <div className="source-list">
          {field.rows.map(({ title, value }) => (
            <span key={title}>
              <b>{title}</b>
              <strong>{value}</strong>
            </span>
          ))}
        </div>
      )}
      {inspect && id !== 'coins' && id !== 'chips' && id !== 'manuals' && (
        <button className="cost-recipe" onClick={() => inspect(id)}>
          查看合成表 <ChevronRight size={15} />
        </button>
      )}
    </>
  )
}

export function UpgradeCosts({
  profile,
  cost,
  inspect,
}: {
  profile: Profile
  cost: Supplies
  inspect?: Inspect
}) {
  const h = profile.heroes
  const common = (['manuals', 'chips', 'coins'] as const).map((id) => ({ id, have: h[id], need: cost[id] }))
  const parts = stockEntries(cost.stock).map(([id, need]) => ({ id, have: h.stock[id] ?? 0, need }))
  const [open, show] = useState<{ id: UpgradeItem; anchor: HTMLButtonElement; pinned: boolean }>()
  const [offset, setOffset] = useState(0)
  const strip = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const timer = useRef<number>(0)
  const infoId = useId()
  const active = open && [...common, ...parts].find((item) => item.id === open.id)
  const stop = () => clearTimeout(timer.current)
  const dismiss = () => {
    stop()
    show(undefined)
  }
  const leave = () => {
    stop()
    timer.current = window.setTimeout(() => show((current) => (current?.pinned ? current : undefined)), 180)
  }
  useLayoutEffect(() => {
    const panel = card.current
    if (!open || !panel) return
    panel.showPopover()
    const trigger = open.anchor.getBoundingClientRect()
    const { width, height } = panel.getBoundingClientRect()
    const gap = 9
    const space = trigger.left - width - gap
    const left =
      space >= gap
        ? space
        : trigger.right + width + gap * 2 <= innerWidth
          ? trigger.right + gap
          : Math.min(innerWidth - width - gap, Math.max(gap, trigger.x + trigger.width / 2 - width / 2))
    const top =
      space >= gap || left > trigger.right
        ? trigger.top + (trigger.height - height) / 2
        : trigger.top > height + gap
          ? trigger.top - height - gap
          : trigger.bottom + gap
    panel.style.left = left + 'px'
    panel.style.top = Math.max(gap, Math.min(innerHeight - height - gap, top)) + 'px'
    function outside(e: Event) {
      if (!panel!.contains(e.target as Node) && !open!.anchor.contains(e.target as Node)) dismiss()
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        dismiss()
      }
    }
    window.addEventListener('resize', dismiss)
    document.addEventListener('scroll', outside, true)
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outside, true)
    document.addEventListener('keydown', escape, true)
    return () => {
      stop()
      panel.hidePopover()
      document.removeEventListener('keydown', escape, true)
      document.removeEventListener('focusin', outside, true)
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('scroll', outside, true)
      window.removeEventListener('resize', dismiss)
    }
  }, [open])
  function tile({ id, have, need }: Cost) {
    const { name, color } = itemInfo(id)
    const current = open?.id === id
    return (
      <button
        key={id}
        className="cost-item"
        data-cost={id}
        data-short={have < need}
        aria-label={name + '，持有 ' + have + '，需要 ' + need}
        aria-expanded={current}
        aria-controls={current ? infoId : undefined}
        style={{ '--material-color': color } as CSSProperties}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse' && !open?.pinned) {
            stop()
            show({ id, anchor: e.currentTarget, pinned: false })
          }
        }}
        onPointerLeave={leave}
        onFocus={(e) => {
          if (e.currentTarget.matches(':focus-visible')) show({ id, anchor: e.currentTarget, pinned: false })
        }}
        onClick={(e) => {
          stop()
          if (current && open.pinned) dismiss()
          else show({ id, anchor: e.currentTarget, pinned: true })
        }}
      >
        {art(id)}
        <span>
          <b>{have}</b> / {need}
        </span>
      </button>
    )
  }
  function shift(direction: number) {
    const row = strip.current!
    row.scrollBy({ left: direction * row.clientWidth * 0.9, behavior: 'smooth' })
  }
  return (
    <div className="upgrade-costs">
      <div className="basic-costs">{common.map(tile)}</div>
      <div className="stock-costs">
        {parts.length > 3 && (
          <button
            className="cost-shift"
            aria-label="向前查看材料"
            disabled={offset === 0}
            onClick={() => shift(-1)}
          >
            <ChevronLeft />
          </button>
        )}
        <div
          className="cost-strip"
          ref={strip}
          onScroll={(e) => {
            const row = e.currentTarget
            setOffset(
              row.scrollLeft < 1 ? 0 : row.scrollLeft + row.clientWidth >= row.scrollWidth - 1 ? 2 : 1,
            )
          }}
        >
          {parts.map(tile)}
        </div>
        {parts.length > 3 && (
          <button
            className="cost-shift"
            aria-label="向后查看材料"
            disabled={offset === 2}
            onClick={() => shift(1)}
          >
            <ChevronRight />
          </button>
        )}
      </div>
      {active && (
        <div
          id={infoId}
          ref={card}
          popover="manual"
          className="cost-popover"
          data-info={active.id}
          role="region"
          aria-label={itemInfo(active.id).name + '详情'}
          onPointerEnter={stop}
          onPointerLeave={leave}
          style={{ '--material-color': itemInfo(active.id).color } as CSSProperties}
        >
          <button onClick={dismiss} className="cost-close" aria-label="关闭物品信息">
            <X size={17} />
          </button>
          <ItemDetails profile={profile} inspect={inspect} item={active} />
        </div>
      )}
    </div>
  )
}
