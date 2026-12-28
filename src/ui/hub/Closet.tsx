import { useLayoutEffect, useRef, useState } from 'react'
import { Box, Check, ChevronRight, LockKeyhole, Star, Sparkles } from 'lucide-react'
import { Dialog } from '../shared'
import { asset } from '../assets'
import { sound } from '../sfx'
import { collection, kinds, byId, exchange, type Kind, type Collectible } from './collection'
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
  const [id, select] = useState(start ?? items.equipped.star)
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
  const equipped = items.equipped[kind] === id
  const cost = exchange[t.grade]
  const role = byId[items.equipped.avatar].role
  const pick = (key: Kind) => select(items.equipped[key])
  function wear() {
    if (apply({ type: 'wear', id }).next.items.equipped[kind] === id) {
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
                if (!only && !own(t)) pick(kind)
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
                {items.equipped[kind] === i.id ? (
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
            <Preview art={t} portrait={role} />
          </div>
          {t.role && (
            <button className="gallery-access" aria-label="查看 3D 棋子" onClick={() => preview(t.role!)}>
              <Box size={16} /> 3D 棋子
            </button>
          )}
          <div className="fitting-label">
            <small>
              {t.grade !== '基础' && <b>{t.grade}</b>}
              {kinds[t.kind]} · {own(t) ? '已收藏' : '未拥有'}
            </small>
            <h2>{t.name}</h2>
            <p>{t.text}</p>
            {own(t) ? (
              <div className="wear-actions">
                <button className={equipped ? 'metal-btn' : 'signal-btn'} disabled={equipped} onClick={wear}>
                  {equipped ? (
                    <>
                      <Check size={16} />
                      已装备
                    </>
                  ) : (
                    '立即装备'
                  )}
                </button>
                <button className="metal-btn" onClick={() => go('hall')}>
                  回大厅
                  <ChevronRight size={14} />
                </button>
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
                      前往抽卡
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
