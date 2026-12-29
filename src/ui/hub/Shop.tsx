import { useState, type CSSProperties } from 'react'
import { ArrowRight, Check, Clock3, Minus, Plus, ShoppingBag } from 'lucide-react'
import { roles } from '../../game/roles'
import { Dialog, Face } from '../shared'
import { CostumeArt } from '../Look'
import { appearance } from '../appearance'
import { sound } from '../sfx'
import { HubTitle, Preview, tint, type HubState } from './Kit'
import { byId, collection, storeCurrency, storePrice, wearing, type Collectible } from './collection'
import { Purchase } from './Closet'
import { Coin, PassIcon } from './Resources'
import { SupplyArt } from './SupplyArt'
import { branches, materialById, tierNames } from './materials'
import { offers, stockOf, type SupplyOffer } from './store'
import {
  Bolt,
  Cog,
  Cable,
  Magnet,
  ScanBarcode,
  Scroll,
  Radio,
  SatelliteDish,
  BatteryCharging,
  Bandage,
} from 'lucide-react'

const sections = [
  ['star', '特员皮肤'],
  ['materials', '每日补给'],
  ['scene', '背景'],
  ['die', '骰子'],
  ['frame', '头像框'],
] as const
type Section = (typeof sections)[number][0]
const stock = collection.filter((t) => storePrice(t) > 0)
const glyphs = {
  speed: [Bolt, Cog],
  routes: [Cable, Magnet],
  supply: [Scroll, ScanBarcode],
  intel: [Radio, SatelliteDish],
  support: [Bandage, BatteryCharging],
}
function detail(o: SupplyOffer) {
  if (o.id === 'manuals')
    return { symbol: '通用教材', text: '特员升级时使用，需搭配同名卡、芯片和专属材料。', accent: '#80cbff' }
  if (o.id === 'chips')
    return { symbol: '通用组件', text: '特员升级通用芯片。每日前两场自由对局也可获得。', accent: '#dfadff' }
  const m = materialById[o.id],
    group = branches[m.type]
  return {
    symbol: group.label + ' · ' + tierNames[m.tier - 1] + ' 阶',
    text: group.label + '型特员的升级材料。在背包中可以用 4 件合成 1 件「' + group.names[m.tier] + '」。',
    accent: group.color,
  }
}
function Goods({ offer: o }: { offer: SupplyOffer }) {
  if (o.id === 'manuals' || o.id === 'chips') return <SupplyArt kind={o.id} />
  const m = materialById[o.id]
  const Icon = glyphs[m.type][m.tier - 1]
  return (
    <svg className="cargo" viewBox="0 0 100 94" fill="none" aria-hidden>
      <path d="M6 23 61 9 94 22V75L36 90 6 76Z" fill="#061629" stroke="currentColor" strokeWidth="1.5" />
      <path d="M6 23 61 9 94 22 36 37Z" fill="currentColor" />
      <path d="M6 23 36 37V90L6 76Z" fill="currentColor" opacity=".36" />
      <path d="M9 30 32 41V83L9 73Z" fill="#172d47" />
      <path d="M16 29 16 50M26 33V54M11 61 28 69m-17-4 17 8" stroke="currentColor" strokeWidth="2.4" />
      <path d="M48 27 73 21 59 16 36 22Z" stroke="#123955" strokeWidth="3" />
      <g transform="translate(39 40) skewY(-14)">
        <path d="M0 0H51V46H0Z" stroke="currentColor" strokeWidth="2.5" />
        <path d="M4 3H48V44H4Z" fill="currentColor" opacity=".17" />
        <Icon x="10" y="5" width="32" height="32" strokeWidth="1.7" />
        <path d="M4 42h43" stroke="currentColor" strokeDasharray="2 1 3 2 4 3" />
      </g>
      <path d="M74 5h19v16H74Z" fill="#061629" stroke="currentColor" />
      <text x="83.5" y="17" fill="currentColor" fontWeight="800" fontSize="11" textAnchor="middle">
        {tierNames[m.tier - 1]}
      </text>
    </svg>
  )
}
function Order({ offer, hub }: { offer: SupplyOffer; hub: HubState }) {
  const { heroes, day } = hub.profile
  const previous = day.purchases?.[offer.id] ?? 0
  const remaining = offer.limit - previous
  const max = Math.min(remaining, Math.floor(heroes.coins / offer.price))
  const [quantity, ask] = useState(0)
  const total = quantity * offer.price
  function checkout() {
    const { award } = hub.apply({ type: 'order', id: offer.id, quantity, day: day.key, previous })
    ask(0)
    if (award) sound('card', hub.soundOn)
    else hub.note('余额或今日余量已变化，请重新选择')
  }
  return (
    <>
      <button className="signal-btn order-pack" disabled={!max} onClick={() => ask(1)}>
        {!remaining ? (
          '今日售罄'
        ) : !max ? (
          '还差 ' + (offer.price - heroes.coins) + ' 代币'
        ) : (
          <>
            <Coin />
            {offer.price}　购买补给
          </>
        )}
      </button>
      {quantity > 0 && (
        <Dialog title="确认购买" close={() => ask(0)}>
          <div className="confirm-swap order-review">
            <h3>
              {offer.name} × {quantity * offer.amount}
            </h3>
            <p>
              每份 {offer.amount} 件　·　今日还可购买 {remaining} 份
            </p>
            <div className="order-stepper">
              <button
                className="metal-btn"
                aria-label="减少一份"
                onClick={() => ask(quantity - 1)}
                disabled={quantity <= 1}
              >
                <Minus />
              </button>
              <strong aria-live="polite">{quantity} 份</strong>
              <button
                className="metal-btn"
                aria-label="增加一份"
                onClick={() => ask(quantity + 1)}
                disabled={quantity >= max}
              >
                <Plus />
              </button>
            </div>
            <p>
              消耗 {total} 代币，购买后剩余 {heroes.coins - total} 代币。
            </p>
            <div>
              <button className="metal-btn" onClick={() => ask(0)}>
                取消
              </button>
              <button className="signal-btn" disabled={quantity > max} onClick={checkout}>
                确认购买
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  )
}
function AppearanceActions({ t, hub }: { t: Collectible; hub: HubState }) {
  const {
    profile: { heroes, items },
    go,
    apply,
  } = hub
  if (!items.owned.includes(t.id)) return <Purchase hub={hub} t={t} />
  if (t.kind === 'star')
    return (
      <button
        className="signal-btn"
        onClick={() =>
          go(heroes.units[t.role] ? 'skins' : 'heroes', heroes.units[t.role] ? t.role + '@' + t.id : t.role)
        }
      >
        {heroes.units[t.role] ? '前往衣橱' : '查看特员'} <ArrowRight size={16} />
      </button>
    )
  const worn = wearing(items, t)
  return (
    <button
      className="signal-btn"
      disabled={worn}
      onClick={() => {
        const { next } = apply({ type: 'wear', id: t.id })
        if (wearing(next.items, t)) hub.note('已装备　' + t.name)
      }}
    >
      {worn ? '已装备' : '立即装备'}
    </button>
  )
}
function StockScene({ t, portrait, large = false }: { t: Collectible; portrait: string; large?: boolean }) {
  if (t.kind === 'star')
    return large ? <CostumeArt look={appearance(t.role, t.id)} /> : <Face id={t.role} variant={t.id} />
  return <Preview art={t} portrait={portrait} />
}
export function Shop({ hub, start, back }: { hub: HubState; start?: string; back: 'bag' | 'hall' }) {
  const {
    go,
    profile: { items, heroes, day },
  } = hub
  const [section, change] = useState<Section>(sections.find(([k]) => k === start)?.[0] ?? 'star')
  const [index, select] = useState(0)
  const list = stock.filter((t) => t.kind === section)
  const t = list[index]
  const offer = section === 'materials' ? offers[index] : undefined
  const selected = offer ? detail(offer) : null
  const portrait = byId[items.equipped.avatar].role!
  const included = t && items.owned.includes(t.id)
  const symbols =
    selected?.symbol ??
    (t.kind === 'star' ? roles[t.role].name : sections.find(([key]) => key === section)![1])
  const remaining = offer ? offer.limit - (day.purchases?.[offer.id] ?? 0) : 0
  return (
    <section className="hub-screen store-page">
      <HubTitle title="商城" caption="MARKET" go={go} back={back}>
        <div className="store-cash">
          <span>
            <PassIcon />
            行程币 <b>{heroes.tickets}</b>
          </span>
          <span>
            <Coin />
            代币 <b>{heroes.coins}</b>
          </span>
        </div>
      </HubTitle>
      <div className="store-floor">
        <article
          className="store-bill"
          data-section={section}
          style={selected ? ({ '--accent': selected.accent } as CSSProperties) : tint(t)}
        >
          <div className="bill-art" key={offer?.id ?? t.id}>
            {offer ? <Goods offer={offer} /> : <StockScene t={t} portrait={portrait} large />}
          </div>
          <div className="bill-mark">{symbols}</div>
          <div className="bill-caption">
            <h2>{offer ? offer.name + ' × ' + offer.amount : t.name.split(' · ').at(-1)}</h2>
            <p>{selected?.text ?? t.text}</p>
          </div>
          <div className="bill-checkout">
            {offer ? (
              <div className="material-terms">
                <strong>
                  今日剩余 {remaining} / {offer.limit}
                </strong>
                <small>已持有 {stockOf(heroes, offer.id)} 件</small>
              </div>
            ) : (
              <span>
                {included
                  ? '已收藏'
                  : t.kind === 'star' && !heroes.units[t.role]
                    ? '仅含皮肤 · 未持有特员'
                    : t.kind === 'star'
                      ? '仅含皮肤'
                      : '永久外观'}
              </span>
            )}
            {offer ? (
              <Order key={offer.id + '-' + day.key + '-' + remaining} offer={offer} hub={hub} />
            ) : (
              <AppearanceActions key={t.id} t={t} hub={hub} />
            )}
          </div>
        </article>
        <div className="store-shelves">
          <div className="store-tabs">
            {sections.map(([key, name]) => (
              <button
                key={key}
                aria-pressed={section === key}
                data-section={key}
                onClick={() => {
                  change(key)
                  select(0)
                }}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="stock-header">
            {offer ? (
              <>
                <Clock3 />
                每日 0 点补货 · 每件商品单独限量
              </>
            ) : (
              <>
                <ShoppingBag />
                {section === 'star'
                  ? '行程币购买 · 招募限定皮肤不出售'
                  : '代币购买 · 已购外观可在个人收藏中更换'}
              </>
            )}
            <b>{offer ? offers.length : list.length} 款</b>
          </div>
          <div className="market-grid" key={section} data-shelf={section}>
            {offer
              ? offers.map((o, i) => {
                  const left = o.limit - (day.purchases?.[o.id] ?? 0)
                  return (
                    <button
                      key={o.id}
                      data-offer={o.id}
                      aria-pressed={i === index}
                      onClick={() => select(i)}
                      style={{ '--accent': detail(o).accent } as CSSProperties}
                    >
                      <span className="shelf-product">
                        <Goods offer={o} />
                      </span>
                      <small className="limited">{left ? '余 ' + left + '/' + o.limit : '售罄'}</small>
                      <strong>
                        {o.name} ×{o.amount}
                      </strong>
                      <span className="shelf-price">
                        <Coin />
                        {o.price}
                      </span>
                    </button>
                  )
                })
              : list.map((item, i) => {
                  const own = items.owned.includes(item.id)
                  return (
                    <button
                      key={item.id}
                      data-offer={item.id}
                      aria-pressed={i === index}
                      onClick={() => select(i)}
                      style={tint(item)}
                    >
                      <span className="shelf-product">
                        <StockScene t={item} portrait={portrait} />
                      </span>
                      {item.kind === 'star' && <small className="skin-owner">{roles[item.role].name}</small>}
                      <strong>{item.name.split(' · ').at(-1)}</strong>
                      <span className="shelf-price">
                        {own ? (
                          <>
                            <Check size={16} />
                            已购
                          </>
                        ) : (
                          <>
                            {storeCurrency(item) === 'tickets' ? <PassIcon /> : <Coin />}
                            {storePrice(item)}
                          </>
                        )}
                      </span>
                    </button>
                  )
                })}
          </div>
        </div>
      </div>
    </section>
  )
}
