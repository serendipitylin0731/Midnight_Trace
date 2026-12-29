import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, ChevronRight, ChevronsRight, IdCard, Shirt, UsersRound } from 'lucide-react'
import { roles } from '../../game/roles'
import { FactionMark, Insignia } from '../Look'
import { appearance } from '../appearance'
import { Face, teamName } from '../shared'
import { sound } from '../sfx'
import { ActorTag } from './Concourse'
import type { HubState } from './Kit'
import { costumesFor } from './collection'
import { heroIds } from './heroes'
import './standby.css'

export interface PreviewLook {
  id: string
  variant: string
}
interface Props {
  hub: HubState
  preview: PreviewLook
  setPreview: (choice: PreviewLook) => void
  close: () => void
}

const filters = ['all', 'runner', 'hunter'] as const

// Only the existing lobby scene receives this draft. Keep the selected skin
// per operator while browsing; do not equip it for matches or change the avatar.
export function Standby({ hub, preview, setPreview, close }: Props) {
  const {
    profile: { items, heroes },
    go,
  } = hub
  const { id, variant } = preview
  const [filter, chooseFilter] = useState<(typeof filters)[number]>('all')
  const [wardrobe, keepLook] = useState(() => ({ ...items.skins, [items.showcase]: items.lobbyLook }))
  const selected = useRef<HTMLButtonElement>(null)
  const roster = heroIds.filter(
    (key) => heroes.units[key] && (filter === 'all' || roles[key].side === filter),
  )
  const costumes = costumesFor(id)
  const outfits = ['', ...costumes.filter((t) => items.owned.includes(t.id)).map((t) => t.id)]
  const current = items.showcase === id && items.lobbyLook === variant

  useLayoutEffect(() => {
    selected.current?.scrollIntoView({ block: 'nearest' })
  }, [id, filter])

  function choose(key: string, look = wardrobe[key] ?? '') {
    if (key === id && look === variant) return
    if ((wardrobe[key] ?? '') !== look) keepLook({ ...wardrobe, [key]: look })
    setPreview({ id: key, variant: look })
    sound('select', hub.soundOn)
  }
  function confirm() {
    const { next } = hub.apply({ type: 'showcase', id, look: variant })
    if (next.items.showcase === id && next.items.lobbyLook === variant) {
      close()
    } else hub.note('尚未获得这名特员或服装')
  }
  return (
    <>
      <button className="standby-back" data-back aria-label="取消并返回" onClick={close}>
        <ArrowLeft />
        <b>返回</b>
      </button>
      <ActorTag {...preview} go={go} preview />
      <section className="standby-drawer" aria-label="更换大厅展示">
        <div className="standby-heading">
          <h1>大厅展示</h1>
          <span>
            <UsersRound />
            可选特员 <b>{roster.length}</b>
          </span>
        </div>
        <div className="standby-filters" role="group" aria-label="筛选阵营">
          {filters.map((side) => (
            <button
              key={side}
              data-side={side}
              aria-pressed={filter === side}
              onClick={() => {
                chooseFilter(side)
                if (side !== 'all' && side !== roles[id].side) {
                  const first =
                    roles[items.showcase].side === side
                      ? items.showcase
                      : heroIds.find((key) => roles[key].side === side && heroes.units[key])
                  if (first) choose(first)
                }
              }}
            >
              {side === 'all' ? (
                '全部'
              ) : (
                <>
                  <FactionMark side={side} />
                  {teamName[side]}
                </>
              )}
            </button>
          ))}
        </div>
        <div className="standby-grid" data-small={roster.length <= 3} key={filter}>
          {roster.map((key) => (
            <button
              key={key}
              data-standby={key}
              aria-pressed={id === key}
              aria-label={roles[key].name + (items.showcase === key ? ' · 展示中' : '')}
              ref={id === key ? selected : null}
              onClick={() => choose(key)}
            >
              <Face id={key} variant={wardrobe[key] ?? ''} />
              {items.showcase === key && <span className="standby-pinned">展示中</span>}
              <b>
                <Insignia role={key} />
                {roles[key].name}
              </b>
            </button>
          ))}
        </div>
        <div className="standby-wardrobe">
          <div className="standby-caption">
            <h2>
              <Shirt />
              展示服装
            </h2>
            {costumes.length > 0 && (
              <button onClick={() => go('skins', id + '@' + variant)}>
                全部皮肤
                <ChevronRight />
              </button>
            )}
          </div>
          <div className="standby-variants">
            {outfits.map((look) => (
              <button
                key={look}
                data-standby-look={look || 'original'}
                aria-pressed={variant === look}
                aria-label={appearance(id, look).name}
                onClick={() => choose(id, look)}
              >
                <Face id={id} variant={look} />
                <b>{appearance(id, look).name}</b>
                {variant === look && <Check />}
              </button>
            ))}
          </div>
          <p>更换展示后，出战服装和头像保持不变。</p>
        </div>
        <div className="standby-actions">
          <button className="metal-btn" onClick={() => go('heroes', id)}>
            <IdCard />
            特员档案
          </button>
          <button className="signal-btn" onClick={confirm} disabled={current}>
            {current ? (
              <>
                <Check />
                展示中
              </>
            ) : (
              <>
                确认展示
                <ChevronsRight />
              </>
            )}
          </button>
        </div>
      </section>
    </>
  )
}
