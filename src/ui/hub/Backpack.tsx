import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, ChevronRight, Layers3, FlaskConical, ShoppingBag } from 'lucide-react'
import { roles } from '../../game/roles'
import { Face } from '../shared'
import { heroIds, priceAt, voucherYield } from './heroes'
import { HubTitle, type HubState } from './Kit'
import {
  materials,
  materialById,
  materialKey,
  branches,
  tierNames,
  craftLimit,
  type Material,
} from './materials'
import { Recipes, DropGuide } from './Recipes'
import { maxLevel } from '../../game/availability'
import { MaterialIcon, TicketIcon, VoucherIcon } from './Resources'
import { SupplyArt } from './SupplyArt'
import { currencies, offers } from './store'
import { DispatchSupply } from './DispatchSupply'

const tabs = ['全部', '培养材料', '同名卡', '特殊道具'] as const
interface Slot {
  key: string
  tag: Exclude<(typeof tabs)[number], '全部'>
  name: string
  amount: number
  icon: ReactNode
  detail: string
  jump?: [string, () => void]
  material?: Material
  operator?: string
}
function contents({ profile, go }: HubState) {
  const h = profile.heroes
  const stuff: Slot[] = [
    {
      key: 'tickets',
      name: currencies.tickets,
      amount: h.tickets,
      tag: '特殊道具',
      icon: <TicketIcon />,
      detail: '末班车离站后，票面依然走时。可用于招募特员或兑换商城皮肤。主线三星首通和完成指定任务可获得。',
    },
    {
      key: 'vouchers',
      name: '特员兑换券',
      amount: h.vouchers,
      tag: '特殊道具',
      icon: <VoucherIcon />,
      detail:
        '由同名卡换得。在商城兑换当期特员，已拥有时获得 1 张同名卡。每位每日限兑一次，北京时间零点更新，余券保留。',
      jump: ['特员交易', () => go('shop', 'trade')],
    },
    {
      key: 'manuals',
      name: '训练手册',
      amount: h.manuals,
      tag: '培养材料',
      icon: <SupplyArt kind="manuals" />,
      detail: '通用的特员升级教材，通过主线三星首通、任务与自由对局获得，也可在商城限量购买。',
      jump: ['培养特员', () => go('heroes')],
    },
    {
      key: 'chips',
      name: '进阶芯片',
      amount: h.chips,
      tag: '培养材料',
      icon: <SupplyArt kind="chips" />,
      detail: '升级时用于写入新的战术记录。来自主线三星首通及每天前两局自由对局，也可在商城限量购买。',
      jump: ['主线行动', () => go('story')],
    },
  ]
  for (const { id, name, type, tier } of materials) {
    const amount = h.stock[id]
    if (!amount) continue
    stuff.push({
      key: id,
      material: id,
      name,
      amount,
      tag: '培养材料',
      icon: <MaterialIcon id={id} />,
      detail:
        branches[type].label +
        ' · ' +
        tierNames[tier - 1] +
        ' 阶材料' +
        (offers.some((offer) => offer.id === id) ? ' · 商城限量供应' : ''),
    })
  }
  for (const id of heroIds) {
    const u = h.units[id]
    if (!u?.copies) continue
    stuff.push({
      key: 'copy-' + id,
      operator: id,
      tag: '同名卡',
      name: roles[id].name + '同名卡',
      amount: u.copies,
      icon: <Face id={id} />,
      detail: `每张可激活一个组织的搭档特性、换取 ${voucherYield[roles[id].rank]} 张特员兑换券，或调取一份培养补给。`,
    })
  }
  return stuff.filter((t) => t.amount > 0)
}
function usedBy(id: Material, hub: HubState) {
  const units = hub.profile.heroes.units
  return heroIds
    .filter((key) => {
      const level = units[key]?.level
      return level && level < maxLevel && priceAt(key, level).stock[id]
    })
    .map((key) => roles[key].name)
}

export function Backpack(hub: HubState & { start?: string }) {
  const [tab, choose] = useState<(typeof tabs)[number]>('全部')
  const [key, pick] = useState('')
  const [dispatch, setDispatch] = useState<{ id: string; copies: number }>()
  const [recipe, open] = useState<Material | undefined>(() => materials.find((m) => m.id === hub.start)?.id)
  const list = contents(hub).filter((t) => tab === '全部' || t.tag === tab)
  const selected = list.find((t) => t.key === key) ?? list[0]
  const operator = selected?.operator
  const highlighted = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    highlighted.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [selected?.key, recipe, tab])
  if (recipe) return <Recipes start={recipe} close={() => open(undefined)} hub={hub} />
  const m = selected?.material && materialById[selected.material]
  const users = m ? usedBy(m.id, hub) : []
  const first = m
    ? materialKey(m.type, m.tier === 1 ? 2 : m.tier)
    : (materials.find((t) => t.tier === 2 && craftLimit(hub.profile.heroes.stock, t.id) > 0)?.id ?? 'speed-2')
  return (
    <section className="hub-screen inventory-page">
      <HubTitle title="背包" caption="INVENTORY" go={hub.go}>
        <button className="metal-btn open-recipes" onClick={() => open(first)}>
          <FlaskConical size={16} /> 合成表
        </button>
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
                  : tab === '特殊道具'
                    ? '暂无特殊道具。主线三星首通或完成指定任务可获得' + currencies.tickets + '。'
                    : '暂无培养材料。通关主线或完成任务即可获得。'}
              </p>
            )}
          </div>
        </div>
        <div className="inventory-detail" data-material={m?.id} data-kind={selected?.key} key={selected?.key}>
          {selected ? (
            <>
              <span className="bag-object">
                {selected.key === 'tickets' ? <TicketIcon large /> : selected.icon}
              </span>
              <div className="stock-title">
                <strong>{selected.name}</strong>
                <b>× {selected.amount}</b>
              </div>
              <p>{selected.detail}</p>
              {operator && (
                <div className="copy-actions">
                  <button className="metal-btn" onClick={() => hub.go('heroes', 'bond:' + operator)}>
                    组织搭档
                  </button>
                  <button className="metal-btn" onClick={() => hub.go('shop', 'trade@' + operator)}>
                    特员交易
                  </button>
                  <button
                    className="signal-btn open-dispatch"
                    onClick={() => setDispatch({ id: operator, copies: selected.amount })}
                  >
                    特员调货
                  </button>
                </div>
              )}
              {selected.key === 'tickets' && (
                <div className="ticket-actions">
                  <button className="metal-btn" onClick={() => hub.go('shop', 'star')}>
                    兑换皮肤
                  </button>
                  <button className="signal-btn" onClick={() => hub.go('draw')}>
                    特员招募
                  </button>
                </div>
              )}
              {m && (
                <>
                  {users.length > 0 && (
                    <p className="part-users">
                      {users.slice(0, 3).join('、')}
                      {users.length > 3 ? '等' : ''}下次升级会用到此材料。
                    </p>
                  )}
                  <DropGuide id={m.id} profile={hub.profile} />
                  <button className="link-btn" onClick={() => open(first)}>
                    {m.tier === 1 ? '合成 ' + materialById[first].name : '查看合成配方'}
                    <ArrowRight size={16} />
                  </button>
                </>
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
      {dispatch && <DispatchSupply {...dispatch} hub={hub} close={() => setDispatch(undefined)} />}
    </section>
  )
}
