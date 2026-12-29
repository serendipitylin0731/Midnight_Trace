import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, ChevronRight, Layers3, ListFilter, ShoppingBag } from 'lucide-react'
import { roles } from '../../game/roles'
import { Face } from '../shared'
import { heroIds } from './heroes'
import { HubTitle, type HubState } from './Kit'
import { materials, branches, tierNames, recipe, type Material } from './materials'
import { MaterialIcon } from './Resources'
import { SupplyArt } from './SupplyArt'
import { sound } from '../sfx'
import { offers } from './store'

const tabs = ['全部', '培养材料', '同名卡'] as const
interface Slot {
  key: string
  tag: Exclude<(typeof tabs)[number], '全部'>
  name: string
  amount: number
  icon: ReactNode
  detail: string
  jump?: [string, () => void]
  material?: Material
}
function contents({ profile, go }: HubState) {
  const h = profile.heroes
  const stuff: Slot[] = [
    {
      key: 'manuals',
      name: '训练手册',
      amount: h.manuals,
      tag: '培养材料',
      icon: <SupplyArt kind="manuals" />,
      detail: '通用的特员升级教材，通过主线首通、任务与自由对局获得，也可在商城限量购买。',
      jump: ['培养特员', () => go('heroes')],
    },
    {
      key: 'chips',
      name: '进阶芯片',
      amount: h.chips,
      tag: '培养材料',
      icon: <SupplyArt kind="chips" />,
      detail: '升级时用于写入新的战术记录。来自主线首通及每天前两局自由对局，也可在商城限量购买。',
      jump: ['主线行动', () => go('story')],
    },
  ]
  for (const { id, name, type, tier, source } of materials) {
    const owner = heroIds.filter((id) => roles[id].style === type && h.units[id]).map((id) => roles[id].name)
    stuff.push({
      key: id,
      material: id,
      name,
      amount: h.stock[id] ?? 0,
      tag: '培养材料',
      icon: <MaterialIcon id={id} />,
      detail:
        branches[type].label +
        '专精 · ' +
        tierNames[tier - 1] +
        ' 阶。用于 Lv.' +
        tier +
        ' → ' +
        (tier + 1) +
        '。' +
        (source ? '主线首通或使用低一阶材料合成。' : '主线首通或派出该类特员完成自由对局。') +
        (offers.some((offer) => offer.id === id) ? '商城每日限量供应。' : '') +
        (owner.length
          ? '适用特员有' +
            owner.slice(0, 4).join('、') +
            (offers.some((offer) => offer.id === id) ? '商城每日限量供应。' : '') +
            (owner.length > 4 ? '等。' : '。')
          : ''),
    })
  }
  for (const id of heroIds) {
    const u = h.units[id]
    if (!u?.copies) continue
    stuff.push({
      key: 'copy-' + id,
      tag: '同名卡',
      name: roles[id].name + '同名卡',
      amount: u.copies,
      icon: <Face id={id} />,
      detail: '仅用于提升' + roles[id].name + '的等级。重复招募或重复获得同一特员时转为同名卡。',
      jump: ['查看特员', () => go('heroes', id)],
    })
  }
  return stuff
}
export function Backpack(hub: HubState) {
  const [tab, choose] = useState<(typeof tabs)[number]>('全部')
  const [key, pick] = useState('')
  const [onlyOwned, filterOwned] = useState(false)
  const all = contents(hub)
  const list = all
    .filter((t) => (tab === '全部' || t.tag === tab) && (!onlyOwned || t.amount))
    .sort((a, b) => Number(!a.amount) - Number(!b.amount))
  const selected = list.find((t) => t.key === key) ?? list[0]
  const highlighted = useRef<HTMLButtonElement>(null)
  // Following a recipe can reveal a material several rows away.
  useLayoutEffect(() => {
    highlighted.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [selected?.key, selected?.amount, onlyOwned, tab])
  const m = materials.find((m) => m.id === selected?.material)
  const target = m && materials.find((t) => t.source === m.id)
  const source = m?.source && materials.find((t) => t.id === m.source)
  const amount = (k: Material) => hub.profile.heroes.stock[k] ?? 0
  const craftable = source ? Math.floor(amount(source.id) / recipe) : 0
  function craft(quantity: number) {
    if (!m || !quantity) return
    const { award } = hub.apply({ type: 'craft', id: m.id, quantity })
    if (award) sound('card', hub.soundOn)
    else hub.note('材料不足')
  }
  return (
    <section className="hub-screen inventory-page">
      <HubTitle title="背包" caption="INVENTORY" go={hub.go}>
        {tab !== '同名卡' && (
          <button
            className="metal-btn bag-empty"
            aria-pressed={onlyOwned}
            onClick={() => filterOwned(!onlyOwned)}
          >
            <ListFilter size={16} /> 只看持有
          </button>
        )}
        <button className="metal-btn" onClick={() => hub.go('shop', 'materials')}>
          <ShoppingBag size={16} /> 材料商城
        </button>
      </HubTitle>
      <div className="inventory-shell">
        <div className="inventory-main">
          <div className="switch-track">
            {tabs.map((label) => (
              <button
                aria-pressed={tab === label}
                key={label}
                onClick={() => {
                  choose(label)
                  pick('')
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="inventory-grid" key={tab}>
            {list.map((t) => (
              <button
                key={t.key}
                data-stock={t.key}
                ref={selected === t ? highlighted : null}
                data-family={t.tag}
                aria-pressed={selected === t}
                className={!t.amount ? 'empty-slot' : ''}
                onClick={() => pick(t.key)}
              >
                <span className="bag-object">{t.icon}</span>
                <b>{t.name}</b>
                <small>×{t.amount}</small>
              </button>
            ))}
            {!list.length && (
              <p className="empty-pocket">
                {tab === '同名卡'
                  ? '还没有同名卡。重复获得特员时自动收纳。'
                  : '暂无培养材料。通关主线或完成任务即可获得。'}
              </p>
            )}
          </div>
        </div>
        <div className="inventory-detail" data-kind={selected?.key} key={selected?.key}>
          {selected ? (
            <>
              <span className="bag-object">{selected.icon}</span>
              <div className="stock-title">
                <strong>{selected.name}</strong>
                <b>× {selected.amount}</b>
              </div>
              <p>{selected.detail}</p>
              {source && (
                <>
                  <div className="craft-recipe">
                    <MaterialIcon id={source.id} />
                    {source.name}　{amount(source.id)} / {recipe}
                  </div>
                  <div className="craft-actions">
                    <button className="signal-btn" disabled={!craftable} onClick={() => craft(1)}>
                      合成 1 件
                    </button>
                    {craftable > 1 && (
                      <button className="metal-btn" onClick={() => craft(craftable)}>
                        全部 ×{craftable}
                      </button>
                    )}
                  </div>
                </>
              )}
              {target && (
                <button
                  className="link-btn"
                  onClick={() => {
                    filterOwned(false)
                    pick(target.id)
                  }}
                >
                  合成 {target.name}
                  <ArrowRight size={16} />
                </button>
              )}
              {selected.jump && (
                <button className="signal-btn" onClick={selected.jump[1]}>
                  {selected.jump[0]}
                  <ChevronRight size={16} />
                </button>
              )}
            </>
          ) : (
            <div className="inventory-start">
              <Layers3 size={44} />
              <button className="signal-btn" onClick={() => hub.go(tab === '同名卡' ? 'draw' : 'story')}>
                {tab === '同名卡' ? '前往招募' : '主线行动'}
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
