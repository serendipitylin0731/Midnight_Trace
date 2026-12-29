import { useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronLeft, LockKeyhole, Sparkles, Shirt, Play } from 'lucide-react'
import { performances, releases, series, skinSeries } from '../skinSeries'
import { Dialog, Face, teamName } from '../shared'
import { CostumeArt, Insignia, lookStyle } from '../Look'
import { Showcase } from '../Showcase'
import { appearance } from '../appearance'
import { roles } from '../../game/roles'
import { sound } from '../sfx'
import {
  byId,
  collection,
  kinds,
  storePrice,
  storeCurrency,
  wearing,
  costumesFor,
  type Collectible,
} from './collection'
import { Coin, Preview, HubTitle, tint, type HubState } from './Kit'
import { OutfitPins } from './OutfitPins'
import { skinPool, bonusRate } from './banners'
import { isHero } from './heroes'
import { currencies, currencyUnit } from './store'
import { SkyCover } from './CityMotion'
import { useDaylight } from './Daylight'
import { quests, ready } from './progress'
import { TicketIcon } from './Resources'

export function Purchase({ hub, t }: { hub: HubState; t: Collectible }) {
  const [asked, ask] = useState(false)
  const { heroes, items } = hub.profile
  const cost = storePrice(t)
  const pool = skinPool(t.id)
  const currency = storeCurrency(t)
  const unit = currencyUnit(currency)
  const balance = heroes[currency]
  const short = cost - balance
  function buy() {
    const { award } = hub.apply({ type: 'swap', id: t.id })
    ask(false)
    if (award) sound('card', hub.soundOn)
    else hub.note('持有数量或收藏已变化，请重新查看')
  }
  if (pool)
    return (
      <div className="buy-item">
        <small>
          仅在「{pool.title}」招募时有 {bonusRate}% 概率额外获得
        </small>
        <button className="signal-btn" onClick={() => hub.go('draw', pool.id)}>
          前往招募池
        </button>
      </div>
    )
  if (!cost && t.kind !== 'avatar') {
    const milestone = quests(hub.profile, 'road').find((q) => q.cosmetic === t.id)
    if (!milestone) return null
    return (
      <div className="buy-item">
        <small>
          成就「{milestone.name}」 · {milestone.text}　{Math.min(milestone.value, milestone.goal)} /{' '}
          {milestone.goal}
        </small>
        <button className="signal-btn" onClick={() => hub.go('tasks', milestone.id)}>
          {ready(milestone) ? '前往领取' : '查看成就'}
        </button>
      </div>
    )
  }
  if (!cost)
    return (
      <button className="metal-btn" onClick={() => hub.go('heroes', t.role)}>
        获得{roles[t.role!].name}后解锁
      </button>
    )
  return (
    <div className="buy-item">
      <button className="signal-btn purchase" onClick={() => ask(true)} disabled={short > 0}>
        {currency === 'tickets' ? <TicketIcon /> : <Coin />}
        {cost}　{t.kind === 'star' ? '兑换皮肤' : '购买外观'}
      </button>
      {short > 0 && (
        <small>
          还差 {short} {unit} ·{' '}
          {currency === 'tickets' ? '主线三星首通或完成任务可获得' : '完成对局或签到可获得'}
        </small>
      )}
      {asked && (
        <Dialog title={t.kind === 'star' ? '确认兑换' : '确认购买'} close={() => ask(false)}>
          <div className="confirm-swap">
            <Sparkles size={26} />
            <h3>{t.name}</h3>
            <p>
              消耗 {cost} {unit}，剩余 {balance - cost} {unit}。
            </p>
            {t.kind === 'star' && !heroes.units[t.role] && (
              <p>仅含皮肤，获得{roles[t.role].name}后才可使用。</p>
            )}
            <div>
              <button className="metal-btn" onClick={() => ask(false)}>
                取消
              </button>
              <button className="signal-btn" onClick={buy} disabled={short > 0 || items.owned.includes(t.id)}>
                {t.kind === 'star' ? '确认兑换' : '确认购买'}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  )
}
const tabs = ['scene', 'die', 'frame', 'avatar'] as const
type Shelf = (typeof tabs)[number]
const stock = collection.filter((t) => t.kind !== 'star')
export function Closet({
  start,
  fromCareer,
  board,
  ...hub
}: HubState & { start?: string; fromCareer?: boolean; board: string }) {
  const { period } = useDaylight()
  const { profile: p, go, apply, note, soundOn } = hub
  const { items } = p
  const [id, select] = useState(start && stock.some((t) => t.id === start) ? start : items.equipped.scene)
  const t = byId[id]
  const kind = t.kind as Shelf
  const shelf = useRef<HTMLDivElement>(null)
  const [only, filter] = useState(false)
  useLayoutEffect(() => {
    shelf.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })
  }, [kind, only])
  const own = (item: Collectible) => items.owned.includes(item.id)
  const members = stock.filter((t) => t.kind === kind)
  const list = members.filter((i) => !only || own(i))
  const pick = (key: Shelf) => select(items.equipped[key])
  const role = byId[items.equipped.avatar].role
  const equipped = wearing(items, t) && !(kind === 'avatar' && items.avatarLook)
  function wear() {
    if (wearing(apply({ type: 'wear', id }).next.items, t)) {
      sound('card', soundOn)
      note('已装备　' + t.name)
    }
  }
  return (
    <section className="hub-screen closet-page">
      <HubTitle title="我的收藏" caption="COLLECTION" go={go} back={fromCareer ? 'career' : 'hall'}>
        <div className="owned-count">
          <Coin /> {currencies.coins} {p.heroes.coins}{' '}
          <span>
            {' '}
            ·　已拥有 {stock.filter(own).length} / {stock.length}
          </span>
        </div>
      </HubTitle>
      <div className="closet-workspace">
        <div className="wardrobe">
          <div className="switch-track">
            {tabs.map((key) => (
              <button aria-pressed={key === kind} onClick={() => pick(key)} key={key}>
                {kinds[key]}
              </button>
            ))}
          </div>
          <div className="closet-filter">
            <small>
              已拥有 {members.filter(own).length} / {members.length}
            </small>
            <button
              aria-pressed={only}
              onClick={() => {
                if (!only && !own(t)) select(items.equipped[kind])
                filter(!only)
              }}
            >
              <i>{only && <Check size={13} />}</i>仅看已拥有
            </button>
          </div>
          <div ref={shelf} key={kind} className={'shelf shelf-' + kind}>
            {list.map((i) => (
              <button
                style={tint(i)}
                key={i.id}
                data-id={i.id}
                aria-pressed={i === t}
                aria-label={i.name + (own(i) ? ' 已拥有' : ' 未拥有')}
                onClick={() => select(i.id)}
              >
                <div className="mini-art">
                  {i.kind === 'scene' ? (
                    <SkyCover board={board} theme={i.id} period={period} />
                  ) : (
                    <Preview art={i} portrait={role} />
                  )}
                </div>

                {wearing(items, i) ? (
                  <span className="equipped-chip">
                    <Check size={13} />
                  </span>
                ) : (
                  !own(i) && (
                    <span className="locked-chip">
                      <LockKeyhole size={13} />
                    </span>
                  )
                )}
                <b>{i.name}</b>
              </button>
            ))}
          </div>
        </div>

        <div className={'fitting view-' + kind} style={tint(t)} key={id}>
          <div className="fitting-art">
            {t.kind === 'scene' ? (
              <SkyCover board={board} theme={t.id} period={period} />
            ) : (
              <Preview art={t} portrait={role} />
            )}
          </div>
          <div className="fitting-label">
            <small>
              {kinds[t.kind]} · {equipped ? '已装备' : own(t) ? '已收藏' : '未拥有'}
            </small>
            <h2>{t.name}</h2>
            <p>{t.text}</p>
            {own(t) ? (
              <div className="wear-actions">
                <button className={equipped ? 'metal-btn' : 'signal-btn'} onClick={wear} disabled={equipped}>
                  {equipped ? (
                    <>
                      <Check size={15} />
                      已装备
                    </>
                  ) : (
                    '装备'
                  )}
                </button>
                {t.kind === 'avatar' && (
                  <button className="metal-btn" onClick={() => go('heroes', t.role)}>
                    特员档案
                  </button>
                )}
              </div>
            ) : (
              <Purchase hub={hub} t={t} />
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export function Skins({ start, ...hub }: HubState & { start?: string }) {
  const { go, profile, apply, note } = hub
  const { items, heroes } = profile
  const [request, preview] = start?.split('@') ?? []
  const who = request && isHero(request) ? request : items.showcase
  const variants = ['', ...costumesFor(who).map((t) => t.id)]
  const equipped = items.skins[who] ?? ''
  const [id, pick] = useState(variants.includes(preview) ? preview : equipped)
  const [play, perform] = useState(0)
  const performance = releases[id]?.performance
  const t = byId[id]
  const look = appearance(who, id)
  const owned = !id || items.owned.includes(id)
  const agent = roles[who]
  function wear() {
    const { next } = apply(id ? { type: 'wear', id } : { type: 'original', id: who })
    if ((next.items.skins[who] ?? '') === id) {
      sound('card', hub.soundOn)
      note('出战服装已更换为' + look.name)
    }
  }
  return (
    <section className="hub-screen outfit-page">
      <HubTitle title="特员皮肤" caption="WARDROBE" go={go}>
        <div className="owned-count">
          <TicketIcon />
          {currencies.tickets} {heroes.tickets}
        </div>
      </HubTitle>
      <div className="outfit-room" style={lookStyle(look)}>
        <div className="outfit-art">
          <CostumeArt look={look} play={play} />
          {performance && (
            <button className="metal-btn outfit-play" onClick={() => perform(play + 1)}>
              <Play size={15} fill="currentColor" />
              {performances[performance]}
            </button>
          )}
          <button className="metal-btn outfit-back" onClick={() => go('heroes', who)}>
            <ChevronLeft size={16} />
            特员档案
          </button>
          <Showcase role={who} variant={id} zoomable />
          <div className="outfit-name">
            <span>
              <Insignia role={who} />
              {teamName[agent.side]}
            </span>
            <h1>{agent.name}</h1>
          </div>
        </div>
        <div className="outfit-select">
          <div className="outfit-header">
            <h2>
              <Shirt />
              {look.name}
            </h2>
            <span>{id ? (owned ? '已拥有' : '未拥有') : '初始服装'}</span>
          </div>
          <p>
            {releases[id] && '「' + series[skinSeries(id)] + '」'}
            {t?.text ?? agent.name + '的初始服装。获得这名特员时一并解锁。'}
          </p>
          <div className="outfit-options">
            {variants.map((v) => {
              const owned = !v || items.owned.includes(v)
              return (
                <button
                  key={v}
                  data-outfit={v || 'original'}
                  aria-pressed={v === id}
                  onClick={() => {
                    perform(0)
                    pick(v)
                  }}
                >
                  <Face id={who} variant={v} />
                  <strong>{appearance(who, v).name}</strong>
                  <small>
                    {!v
                      ? '原装'
                      : skinPool(v)
                        ? '招募限定'
                        : releases[v]?.performance
                          ? '商城 · 动态'
                          : '商城'}
                  </small>
                  {owned && v === equipped && heroes.units[who] ? <Check /> : !owned ? <LockKeyhole /> : null}
                </button>
              )
            })}
          </div>
          <div className="outfit-tools" key={id}>
            {!owned ? (
              <Purchase hub={hub} t={t} />
            ) : heroes.units[who] ? (
              <>
                <button
                  className={id === equipped ? 'metal-btn' : 'signal-btn'}
                  disabled={id === equipped}
                  onClick={wear}
                >
                  {id === equipped ? '出战中' : '设为出战服装'}
                </button>
                <OutfitPins hub={hub} id={who} variant={id} />
              </>
            ) : (
              <button className="metal-btn" onClick={() => go('heroes', who)}>
                获得特员后可使用
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
