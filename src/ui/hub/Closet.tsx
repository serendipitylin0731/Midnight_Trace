import { useLayoutEffect, useRef, useState } from 'react'
import { Box, Check, ChevronRight, LockKeyhole, Star, Sparkles } from 'lucide-react'
import { Dialog } from '../shared'
import { CostumeArt, Insignia } from '../Look'
import { appearance } from '../appearance'
import { roles } from '../../game/roles'
import { asset } from '../assets'
import { sound } from '../sfx'
import { collection, kinds, byId, exchange, skinOf, wearing, type Kind, type Collectible } from './collection'
import { Coin, Preview, HubTitle, tint, type HubState } from './Kit'

export function Closet({
  profile: p,
  go,
  start,
  apply,
  note,
  soundOn,
  preview,
}: HubState & { start?: string }) {
  const { items } = p
  const favorite = skinOf(items, items.showcase) ?? items.equipped.star
  const [id, select] = useState(start ?? favorite)
  const shelf = useRef<HTMLDivElement>(null)
  const [only, filter] = useState(false)
  useLayoutEffect(() => {
    shelf.current
      ?.querySelector('[aria-pressed=true]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [id, only])
  const [asked, ask] = useState(false)
  const t = byId[id]
  const kind = t.kind
  const members = collection.filter((i) => i.kind === kind)
  const own = (i: Collectible) => items.owned.includes(i.id)
  const list = members.filter((i) => !only || own(i)).sort((a, b) => Number(own(b)) - Number(own(a)))
  const equipped = wearing(items, t)
  const agent = kind === 'star' ? t.role : undefined
  const recruited = !agent || !!p.heroes.units[agent]
  const cost = exchange[t.grade]
  const role = byId[items.equipped.avatar].role
  const pick = (key: Kind) =>
    select(key === 'star' && (!only || items.owned.includes(favorite)) ? favorite : items.equipped[key])
  function wear() {
    if (agent && equipped) {
      const { next } = apply({ type: 'original', id: agent })
      if (!next.items.skins[agent]) note(roles[agent].name + '已恢复原装')
      return
    }
    if (wearing(apply({ type: 'wear', id }).next.items, t)) {
      sound('card', soundOn)
      note('已装备　' + t.name)
    }
  }
  function swap() {
    const { next } = apply({ type: 'swap', id })
    ask(false)
    if (next.items.owned.includes(id)) {
      sound('card', soundOn)
      note('已收藏　' + t.name)
    } else note('星屑不足')
  }
  return (
    <section className="hub-screen closet-page">
      <HubTitle title="我的收藏" caption="COLLECTION" go={go}>
        <div className="owned-count">
          {items.owned.length} <span>/ {collection.length}</span>
        </div>
      </HubTitle>
      <div className="closet-workspace">
        <div className="wardrobe">
          <div className="switch-track">
            {(Object.keys(kinds) as Kind[]).map((key) => (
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
                  <Preview art={i} portrait={role} />
                </div>
                {i.grade !== '基础' && <small className="mini-rank">{i.grade}</small>}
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
        <div className={'fitting view-' + kind} style={tint(t)} key={t.id}>
          <div className="fitting-art">
            {kind === 'star' && (
              <img className="fitting-scene" src={asset(byId[items.equipped.scene].file!)} alt="" />
            )}
            {agent ? (
              <CostumeArt look={appearance(agent, id)} className="asset-star" />
            ) : (
              <Preview art={t} portrait={role} />
            )}
          </div>
          {t.role && (
            <button
              className="gallery-access"
              aria-label="查看 3D 棋子"
              onClick={() => preview(t.role!, agent ? id : undefined)}
            >
              <Box size={16} /> 3D 棋子
            </button>
          )}
          <div className="fitting-label">
            <small>
              {t.grade !== '基础' && <b>{t.grade}</b>}
              {agent && <Insignia role={agent} />}
              {kinds[t.kind]} · {equipped ? '已装备' : own(t) ? '已收藏' : '未拥有'}
              {!recruited && ' · 未招募'}
            </small>
            <h2>{t.name}</h2>
            <p>{t.text}</p>
            {own(t) ? (
              <div className="wear-actions">
                {!recruited && agent ? (
                  <button
                    className="signal-btn"
                    onClick={() => {
                      apply({ type: 'target', id: agent })
                      go('draw', roles[agent].side)
                    }}
                  >
                    招募{roles[agent].name}
                  </button>
                ) : (
                  <button
                    className={equipped ? 'metal-btn' : 'signal-btn'}
                    disabled={equipped && !agent}
                    onClick={wear}
                  >
                    {equipped ? (
                      agent ? (
                        '恢复原装'
                      ) : (
                        <>
                          <Check size={16} />
                          已装备
                        </>
                      )
                    ) : (
                      '立即装备'
                    )}
                  </button>
                )}
                {agent && equipped && items.showcase !== agent ? (
                  <button
                    className="signal-btn"
                    onClick={() => {
                      if (apply({ type: 'showcase', id: agent }).next.items.showcase === agent) go('hall')
                    }}
                  >
                    设为展示
                    <ChevronRight size={14} />
                  </button>
                ) : agent && !equipped ? (
                  <button className="metal-btn" onClick={() => go('heroes', agent)}>
                    特员档案
                    <ChevronRight size={14} />
                  </button>
                ) : (
                  <button className="metal-btn" onClick={() => go('hall')}>
                    回大厅
                    <ChevronRight size={14} />
                  </button>
                )}
              </div>
            ) : (
              <div className="wear-actions">
                <button className="signal-btn" onClick={() => ask(true)} disabled={items.pieces < cost}>
                  <Coin piece />
                  {cost} 兑换
                </button>
                <button
                  className="metal-btn"
                  onClick={() => {
                    if (t.grade === 'SSR') apply({ type: 'wish', id })
                    go('draw', 'cosmetic')
                  }}
                >
                  {t.grade === 'SSR' ? (
                    <>
                      <Star size={15} />
                      设为心愿
                    </>
                  ) : (
                    <>
                      前往寻访
                      <ChevronRight size={15} />
                    </>
                  )}
                </button>
              </div>
            )}
            {!own(t) && (
              <small className="cost-hint">
                {items.pieces < cost
                  ? '还差 ' + (cost - items.pieces) + ' 星屑，重复藏品会自动转化。'
                  : '兑换后永久收藏，可随时更换。'}
              </small>
            )}
          </div>
        </div>
      </div>
      {asked && (
        <Dialog title="星屑兑换" close={() => ask(false)}>
          <div className="confirm-swap">
            <Sparkles size={28} />
            <h3>{t.name}</h3>
            <p>
              消耗 {cost} 星屑兑换此藏品，兑换后剩余 {Math.max(0, items.pieces - cost)} 星屑。
            </p>
            <div>
              <button className="metal-btn" onClick={() => ask(false)}>
                取消
              </button>
              <button className="signal-btn" disabled={items.pieces < cost || own(t)} onClick={swap}>
                确认兑换
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </section>
  )
}
