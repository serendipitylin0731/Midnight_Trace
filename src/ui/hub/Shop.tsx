import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { CityMotion, SkyCover } from './CityMotion'
import { useDaylight } from './Daylight'
import { times, periodAt } from './cityRoutes'
import { keyMinutes, timeLabel } from './dayCycle'
import { boards, cityBoard } from '../../maps/catalog'
import { roles } from '../../game/roles'
import { Dialog, Face } from '../shared'
import { CostumeArt } from '../Look'
import { appearance } from '../appearance'
import { performances, releases, series, skinSeries, type Series } from '../skinSeries'
import { sound } from '../sfx'
import { HubTitle, Preview, tint, type HubState } from './Kit'
import { byId, collection, storePrice, wearing, type Collectible } from './collection'
import { Purchase } from './Closet'
import { Coin, TicketIcon, VoucherIcon } from './Resources'
import { Trade } from './Trade'
import { SupplyArt } from './SupplyArt'
import { branches, materialById, tierNames } from './materials'
import { currencies, currencyUnit, offers, stockOf, type SupplyOffer } from './store'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CloudSun,
  Dices,
  Minus,
  Moon,
  Plus,
  Orbit,
  Play,
  Sparkles,
  ShoppingBag,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react'

const sections = [
  ['star', '特员皮肤'],
  ['trade', '特员交易'],
  ['materials', '每日补给'],
  ['appearance', '外观'],
] as const
const appearances = [
  ['scene', '大厅天幕', CloudSun],
  ['die', '骰子', Dices],
] as const
type Section = (typeof sections)[number][0]
type AppearanceKind = (typeof appearances)[number][0]
const stock = collection.filter((t) => storePrice(t) > 0)
function detail(o: SupplyOffer) {
  if (o.id === 'manuals')
    return { symbol: '通用教材', text: '特员升级时使用，需搭配芯片、行程币和专属材料。', accent: '#80cbff' }
  if (o.id === 'chips')
    return { symbol: '通用组件', text: '特员升级通用芯片。每日前两场自由对局也可获得。', accent: '#dfadff' }
  const m = materialById[o.id],
    group = branches[m.type]
  return {
    symbol: group.label + ' · ' + tierNames[m.tier - 1] + ' 阶',
    text: '特员升级与合成材料。可搭配其他材料合成「' + group.names[m.tier] + '」，在背包的合成表查看配方。',
    accent: group.color,
  }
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
          '还差 ' + (offer.price - heroes.coins) + ' ' + currencyUnit('coins')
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
              消耗 {total} {currencyUnit('coins')}，剩余 {heroes.coins - total} {currencyUnit('coins')}。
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
const lines = Object.keys(series) as Series[]
const skins = stock
  .filter((item) => item.kind === 'star')
  .sort((a, b) => lines.indexOf(skinSeries(a.id)) - lines.indexOf(skinSeries(b.id)))
type ShopSkin = (typeof skins)[number]
function SkinRack({ hub }: { hub: HubState }) {
  const { items, heroes } = hub.profile
  const [line, filter] = useState<Series | 'all'>('all')
  const offers = skins.filter((skin) => line === 'all' || skinSeries(skin.id) === line)
  const ownedSkins = offers.filter((skin) => items.owned.includes(skin.id))
  const rack = [...offers.filter((skin) => !items.owned.includes(skin.id)), ...ownedSkins]
  const row = useRef<HTMLDivElement>(null)
  // Keep native horizontal panning and zoom. A vertical wheel anywhere on
  // the collection or fitting panel moves its own rail, including fine steps.
  const wheelArea = useCallback((area: HTMLElement | null) => {
    if (!area) return
    const wheel = (e: WheelEvent) => {
      const rail = row.current
      if (
        !rail ||
        rail.scrollWidth <= rail.clientWidth ||
        e.ctrlKey ||
        e.shiftKey ||
        Math.abs(e.deltaX) >= Math.abs(e.deltaY)
      )
        return
      e.preventDefault()
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? rail.clientWidth : 1
      rail.scrollLeft += e.deltaY * unit
    }
    area.addEventListener('wheel', wheel, { passive: false })
    return () => area.removeEventListener('wheel', wheel)
  }, [])
  const last = useRef('')
  const [play, perform] = useState(0)
  const [t, select] = useState<ShopSkin>()
  const [original, compare] = useState(false)
  const open = (next?: ShopSkin) => {
    if (next) last.current = next.id
    select(next)
    compare(false)
    perform(0)
  }
  useLayoutEffect(() => {
    const rail = row.current
    const card = rail?.querySelector<HTMLElement>('[data-offer="' + last.current + '"]')
    if (rail && card) {
      const stride = card.offsetWidth + parseFloat(getComputedStyle(rail).columnGap)
      const center = card.offsetLeft - (rail.clientWidth - card.offsetWidth) / 2
      rail.scrollLeft = Math.round(center / stride) * stride
    }
  }, [t, line, ownedSkins.length])
  const scroll = (dir: number) => {
    const rail = row.current
    if (!rail) return
    // The gap after the sixth card is outside the viewport. Account for
    // rounded scroll offsets when paging after a partial wheel movement.
    const page = rail.clientWidth + parseFloat(getComputedStyle(rail).columnGap)
    const start = dir > 0 ? Math.floor((rail.scrollLeft + 1) / page) : Math.ceil((rail.scrollLeft - 1) / page)
    rail.scrollTo({
      left: (start + dir) * page,
      behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth',
    })
  }
  useEffect(() => {
    if (!t) return
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('.veil')) {
        e.preventDefault()
        open()
      }
    }
    window.addEventListener('keydown', keys, true)
    return () => window.removeEventListener('keydown', keys, true)
  }, [t])
  if (t) {
    const own = items.owned.includes(t.id)
    const look = appearance(t.role, original ? '' : t.id)
    const performance = releases[t.id]?.performance
    return (
      <article className="skin-fit" ref={wheelArea} data-series={skinSeries(t.id)} style={tint(t)}>
        <div className="fit-stage">
          <CostumeArt look={look} play={play} />
          <button className="metal-btn fit-back" onClick={() => open()}>
            <ArrowLeft size={16} />
            返回展柜
          </button>
          <button
            className="metal-btn fit-toggle"
            aria-pressed={original}
            onClick={() => {
              perform(0)
              compare(!original)
            }}
          >
            <Orbit size={16} />
            {original ? '查看皮肤' : '对比原装'}
          </button>
          {performance && !original && (
            <button className="metal-btn fit-play" onClick={() => perform(play + 1)}>
              <Play size={15} fill="currentColor" />
              {performances[performance]}
            </button>
          )}
        </div>
        <div className="fit-detail">
          <div className="fit-copy">
            <strong>
              {roles[t.role].name} 　/　
              {original ? '原装对比' : series[skinSeries(t.id)] + (performance ? ' · 动态' : '')}
            </strong>
            <h2>{original ? look.name : t.name.split(' · ').at(-1)}</h2>
            <p>{original ? '当前为原装预览，兑换的是「' + t.name.split(' · ').at(-1) + '」。' : t.text}</p>
          </div>
          <div className="fit-strip" ref={row}>
            {rack.map((skin) => (
              <button
                key={skin.id}
                data-offer={skin.id}
                aria-pressed={skin.id === t.id}
                data-owned={items.owned.includes(skin.id)}
                aria-label={skin.name}
                onClick={() => open(skin)}
              >
                <Face id={skin.role} variant={skin.id} />
              </button>
            ))}
          </div>
          <div className="bill-checkout">
            <span>{own ? '已拥有' : !heroes.units[t.role] ? '仅含皮肤 · 未持有特员' : '仅含皮肤'}</span>
            <AppearanceActions key={t.id} t={t} hub={hub} />
          </div>
        </div>
      </article>
    )
  }
  return (
    <div className="skin-collection" ref={wheelArea}>
      <div className="stock-header skin-lines">
        {(['all', ...lines] as const).map((key) => (
          <button
            key={key}
            data-line={key}
            aria-pressed={line === key}
            onClick={() => {
              last.current = ''
              filter(key)
              if (row.current) row.current.scrollLeft = 0
            }}
          >
            {key === 'all' ? '全部皮肤' : series[key]}
          </button>
        ))}
        <b>
          已拥有 {ownedSkins.length} / {offers.length}
        </b>
        {rack.length > 6 && (
          <>
            <button className="rack-skip" aria-label="上一组皮肤" onClick={() => scroll(-1)}>
              <ChevronLeft />
            </button>
            <button className="rack-skip" aria-label="下一组皮肤" onClick={() => scroll(1)}>
              <ChevronRight />
            </button>
          </>
        )}
      </div>
      <div className="market-grid skin-rack" data-shelf="star" ref={row}>
        {rack.map((skin) => {
          const owned = items.owned.includes(skin.id)
          return (
            <button
              key={skin.id}
              style={
                {
                  ...tint(skin),
                  '--portrait-focus': appearance(skin.role, skin.id).focus + '%',
                } as CSSProperties
              }
              data-series={skinSeries(skin.id)}
              data-offer={skin.id}
              data-owned={owned}
              onClick={() => open(skin)}
            >
              <div className="rack-art">
                <CostumeArt look={appearance(skin.role, skin.id)} thumbnail />
              </div>
              {releases[skin.id]?.performance && (
                <span className="live-label">
                  <Sparkles />
                  动态
                </span>
              )}
              <div className="rack-caption">
                <span>{roles[skin.role].name}</span>
                <b>{skin.name.split(' · ').at(-1)}</b>
              </div>
              <div className="rack-price">
                {owned ? (
                  <>
                    <Check size={16} />
                    已拥有
                  </>
                ) : (
                  <>
                    <TicketIcon />
                    {storePrice(skin)}
                  </>
                )}
                <ChevronRight />
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
const skies = stock.filter((item) => item.kind === 'scene')
const skyTimes = [
  ['auto', '同步', Clock3],
  ['dawn', times.dawn, Sunrise],
  ['day', times.day, Sun],
  ['dusk', times.dusk, Sunset],
  ['night', times.night, Moon],
] as const

function SkyPreview({ hub, board, paused }: { hub: HubState; board: string; paused: boolean }) {
  const { profile } = hub
  const [sky, choose] = useState(skies[0])
  const [original, showBase] = useState(false)
  const scene = original ? 'concourse' : sky.id
  const clock = useDaylight()
  const [preview, setPreview] = useState<number | null>(null)
  const minute = preview ?? clock.minute
  const period = periodAt(minute / 60)
  return (
    <div className="sky-shop" style={tint(sky)}>
      <div className="sky-frame" data-preview={scene}>
        <CityMotion
          board={board}
          title={cityBoard(board).title}
          index={1 + boards.findIndex((b) => b.id === board)}
          theme={scene}
          minute={minute}
          live={preview === null}
          paused={paused}
        />
        <div className="sky-copy">
          <div className="sky-heading">
            <h2>{byId[scene].name}</h2>
            <span className="sky-caption">
              {cityBoard(board).title}　/　{preview === null ? clock.time : '预览 ' + timeLabel(minute)} ·{' '}
              {times[period]}
            </span>
          </div>
          <p>{byId[scene].text}</p>
          <div className="sky-timeline">
            <input
              type="range"
              min="0"
              max="1439"
              step="1"
              value={minute}
              aria-label="预览时间"
              aria-valuetext={timeLabel(minute) + ' · ' + times[period]}
              onChange={(event) => setPreview(event.currentTarget.valueAsNumber)}
            />
          </div>
          <div className="sky-times" role="group" aria-label="预览时段">
            {skyTimes.map(([key, title, Icon]) => (
              <button
                key={key}
                data-time={key}
                aria-pressed={(preview === null ? 'auto' : period) === key}
                onClick={() => setPreview(key === 'auto' ? null : keyMinutes[key])}
              >
                <Icon aria-hidden />
                {title}
              </button>
            ))}
          </div>
        </div>
        <div className="sky-comparison">
          <button aria-pressed={original} onClick={() => showBase(true)}>
            晴空对照
          </button>
          <button aria-pressed={!original} onClick={() => showBase(false)}>
            {sky.name}
          </button>
        </div>
      </div>
      <article>
        <div className="market-grid sky-samples" data-shelf="scene">
          {skies.map((item) => (
            <button
              data-offer={item.id}
              key={item.id}
              aria-pressed={item.id === sky.id}
              onClick={() => {
                choose(item)
                showBase(false)
              }}
            >
              <SkyCover board={board} theme={item.id} minute={minute} />
              <strong>{item.name}</strong>
              {profile.items.owned.includes(item.id) && (
                <span className="sky-owned" aria-label="已收藏">
                  <Check size={12} />
                </span>
              )}
            </button>
          ))}
        </div>
        <div className="bill-checkout">
          <span>{profile.items.owned.includes(sky.id) ? '已收藏' : '永久天幕'}</span>
          <AppearanceActions key={sky.id} t={sky} hub={hub} />
        </div>
      </article>
    </div>
  )
}
export function Shop({
  hub,
  start,
  back,
  board,
  paused,
}: {
  board: string
  paused: boolean
  hub: HubState
  start?: string
  back: 'bag' | 'hall'
}) {
  const {
    go,
    profile: { items, heroes, day },
  } = hub
  const [initialSection, operator] = start?.split('@') ?? []
  const initialKind = appearances.find(([key]) => key === initialSection)?.[0]
  const [section, change] = useState<Section>(
    initialKind ? 'appearance' : (sections.find(([k]) => k === initialSection)?.[0] ?? 'star'),
  )
  const [kind, setKind] = useState<AppearanceKind>(initialKind ?? 'scene')
  const [target, prioritize] = useState(initialSection === 'trade' ? operator : undefined)
  const [index, select] = useState(0)
  const shelf = section === 'appearance' ? kind : section
  const list = stock.filter((t) => t.kind === shelf)
  const t = list[index]
  const offer = section === 'materials' ? offers[index] : undefined
  const selected = offer ? detail(offer) : null
  const portrait = byId[items.equipped.avatar].role!
  const included = t && items.owned.includes(t.id)
  const remaining = offer ? offer.limit - (day.purchases?.[offer.id] ?? 0) : 0
  return (
    <section className="hub-screen store-page">
      <HubTitle title="商城" caption="MARKET" go={go} back={back}>
        <div className="store-cash">
          {section === 'trade' ? (
            <span>
              <VoucherIcon />
              特员兑换券 <b data-vouchers>{heroes.vouchers}</b>
            </span>
          ) : (
            <>
              <span>
                <TicketIcon />
                {currencies.tickets} <b>{heroes.tickets}</b>
              </span>
              <span>
                <Coin />
                {currencies.coins} <b>{heroes.coins}</b>
              </span>
            </>
          )}
        </div>
      </HubTitle>
      <div className="store-nav">
        <div className="store-tabs" role="group" aria-label="商城分类">
          {sections.map(([key, name]) => (
            <button
              key={key}
              aria-pressed={section === key}
              data-section={key}
              onClick={() => {
                if (key === section) return
                prioritize(undefined)
                change(key)
                setKind('scene')
                select(0)
              }}
            >
              {name}
            </button>
          ))}
        </div>
        {section === 'appearance' && (
          <div className="appearance-tabs" role="group" aria-label="外观分类">
            {appearances.map(([key, label, Icon]) => (
              <button
                key={key}
                data-section={key}
                aria-pressed={kind === key}
                onClick={() => {
                  if (kind === key) return
                  setKind(key)
                  select(0)
                }}
              >
                <Icon aria-hidden />
                {label}
                <small>{stock.filter((item) => item.kind === key).length}</small>
              </button>
            ))}
          </div>
        )}
      </div>
      {section === 'star' ? (
        <SkinRack hub={hub} />
      ) : section === 'trade' ? (
        <Trade hub={hub} target={target} />
      ) : shelf === 'scene' ? (
        <SkyPreview hub={hub} board={board} paused={paused} />
      ) : (
        <div className="store-floor">
          <article
            className="store-bill"
            style={selected ? ({ '--accent': selected.accent } as CSSProperties) : tint(t)}
          >
            <div className="bill-art" key={offer?.id ?? t.id}>
              {offer ? <SupplyArt kind={offer.id} /> : <Preview art={t} portrait={portrait} />}
            </div>
            <div className="bill-mark">{selected?.symbol ?? '骰子'}</div>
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
                <span>{included ? '已收藏' : '永久外观'} </span>
              )}
              {offer ? (
                <Order key={offer.id + '-' + day.key + '-' + remaining} offer={offer} hub={hub} />
              ) : (
                <AppearanceActions key={t.id} t={t} hub={hub} />
              )}
            </div>
          </article>
          <div className="store-shelves">
            <div className="stock-header">
              {offer ? (
                <>
                  <Clock3 />
                  每日 0 点补货 · 每件商品单独限量
                </>
              ) : (
                <>
                  <ShoppingBag />
                  另有 4 款骰子可通过生涯成就获得
                </>
              )}
              <b>{offer ? offers.length : list.length} 款</b>
            </div>
            <div className="market-grid" key={shelf} data-shelf={shelf}>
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
                          <SupplyArt kind={o.id} />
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
                          <Preview art={item} portrait={portrait} />
                        </span>

                        <strong>{item.name.split(' · ').at(-1)}</strong>
                        <span className="shelf-price">
                          {own ? (
                            <>
                              <Check size={16} />
                              已购
                            </>
                          ) : (
                            <>
                              <Coin />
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
      )}
    </section>
  )
}
