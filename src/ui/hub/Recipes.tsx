import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { ArrowLeft, Check, ChevronRight, CirclePlus, MapPin, Minus, Plus } from 'lucide-react'
import { HubTitle, type HubState } from './Kit'
import { bestMaps } from './drops'
import type { Profile } from './progress'
import { dailyRepeatLimit } from './campaign'
import { storySources } from './supplySources'
import { sound } from '../sfx'
import { MaterialIcon } from './Resources'
import {
  branches,
  craftLimit,
  materials,
  materialById,
  materialKey,
  recipeFor,
  stockEntries,
  tierNames,
  type Material,
  type Tier,
} from './materials'
import './recipes.css'

export function DropGuide({ id, profile }: { id: Material; profile: Profile }) {
  const drops = bestMaps(id)
  const { best } = storySources(id, profile.story)
  const capped = (profile.day.replayDrops ?? 0) >= dailyRepeatLimit
  return (
    <section className="drop-guide">
      {best.length > 0 && (
        <div className="replay-guide">
          主线重玩
          {capped ? (
            <small>今日已达上限</small>
          ) : (
            best.map((row) => (
              <span key={row.code}>
                {row.code} <strong>{row.repeat}%</strong>
              </span>
            ))
          )}
        </div>
      )}
      {drops.length ? (
        <>
          <div>
            <MapPin size={15} /> 推荐地图 <small>自由对局 · 单次掉落率</small>
          </div>
          <ul>
            {drops.map(({ title, chance }) => (
              <li key={title}>
                {title}
                <strong>{chance}%</strong>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="no-drops">实战不直接掉落，可通过合成获得。</p>
      )}
    </section>
  )
}
function Assembly({ id, hub, inspect }: { id: Material; hub: HubState; inspect: (id: Material) => void }) {
  const limit = craftLimit(hub.profile.heroes.stock, id)
  const [selected, select] = useState(1)
  const count = Math.min(selected, Math.max(1, limit))
  function craft() {
    const { award } = hub.apply({ type: 'craft', id, quantity: count })
    if (award) {
      sound('card', hub.soundOn)
      select(1)
    } else hub.note('材料不足，请重新查看配方')
  }
  const parts = stockEntries(recipeFor(id))
  const have = hub.profile.heroes.stock
  return (
    <>
      <div className="assembly-title">
        <b>所需材料</b>
        <small>{limit ? '最多可合成 ' + limit + ' 件' : '点击原料查看来源'}</small>
      </div>
      <div className="craft-recipe">
        {parts.map(([input, n]) => {
          const held = have[input] ?? 0,
            cost = count * n
          return (
            <button
              key={input}
              data-input={input}
              onClick={() => inspect(input)}
              title={'查看' + materialById[input].name + '来源'}
            >
              <MaterialIcon id={input} />
              <strong>
                {materialById[input].name} ×{cost}
              </strong>
              <small>
                {held > 0 && '持有 ' + held}
                {cost > held ? <b>还缺 {cost - held}</b> : <Check />}
              </small>
              <ChevronRight />
            </button>
          )
        })}
      </div>
      <div className="craft-actions" role="group" aria-label="合成数量">
        <button aria-label="减少数量" disabled={count <= 1} onClick={() => select(count - 1)}>
          <Minus />
        </button>
        <strong aria-live="polite">{count}</strong>
        <button aria-label="增加数量" disabled={count >= limit} onClick={() => select(count + 1)}>
          <Plus />
        </button>
        <button aria-label="最大数量" disabled={count >= limit} onClick={() => select(limit)}>
          最大
        </button>
        <button className="signal-btn" disabled={!limit} onClick={craft}>
          {limit ? '合成 ' + count + ' 件' : '材料不足'}
        </button>
      </div>
    </>
  )
}

function baseProducts(id: Material) {
  return materials.filter((item) => recipeFor(item.id)[id])
}
const colors = (id: Material) => ({ '--part': branches[materialById[id].type].color }) as CSSProperties

export function Recipes({ start, close, hub }: { start: Material; close: () => void; hub: HubState }) {
  const stock = hub.profile.heroes.stock
  // Ingredients link down the tree. Keep the exact parent at each step.
  const [path, setPath] = useState([start])
  const id = path[path.length - 1]
  const { name, type, tier } = materialById[id]
  const current = useRef<HTMLButtonElement>(null)
  const back = path.length > 1 ? () => setPath(path.slice(0, -1)) : close
  useLayoutEffect(() => {
    current.current?.scrollIntoView({ block: 'nearest' })
  }, [id])
  useEffect(() => {
    const keydown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('.veil')) return
      e.preventDefault()
      back()
    }
    window.addEventListener('keydown', keydown, true)
    return () => window.removeEventListener('keydown', keydown, true)
  }, [back])
  const targets = materials.filter((item) => item.tier === tier)
  return (
    <section className="hub-screen recipe-page">
      <HubTitle title="合成表" caption="WORKSHOP" back="bag" go={close}>
        {path.length > 1 && (
          <button className="metal-btn recipe-previous" onClick={back}>
            <ArrowLeft size={16} /> 返回{materialById[path[path.length - 2]].name}
          </button>
        )}
      </HubTitle>
      <div className="assembly-floor">
        <div className="assembly-index">
          <div className="switch-track">
            {tierNames.map((label, i) => (
              <button
                key={label}
                data-tier-tab={i + 1}
                aria-pressed={tier === i + 1}
                onClick={() => setPath([materialKey(type, (i + 1) as Tier)])}
              >
                {label} {i === 0 ? '原料' : '阶'}
              </button>
            ))}
          </div>
          <div className="assembly-grid">
            {targets.map((target) => {
              const available = tier > 1 && craftLimit(stock, target.id) > 0
              return (
                <button
                  key={target.id}
                  style={colors(target.id)}
                  data-recipe={target.id}
                  ref={id === target.id ? current : null}
                  aria-pressed={id === target.id}
                  onClick={() => setPath([target.id])}
                >
                  <MaterialIcon id={target.id} />
                  <span>
                    <strong>{target.name}</strong>
                    <small>
                      {available ? (
                        <>
                          <CirclePlus /> 可合成
                        </>
                      ) : (
                        branches[target.type].label
                      )}
                    </small>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
        <article key={id} className="assembly-detail" style={colors(id)} data-product={id}>
          <div className="assembly-hero">
            <MaterialIcon id={id} />
            <div>
              <small>
                {branches[type].label}　/　{tierNames[tier - 1]} 阶材料
              </small>
              <h2>{name}</h2>
            </div>
            <strong>{stock[id] ? '持有 ×' + stock[id] : '未持有'}</strong>
          </div>
          <DropGuide id={id} profile={hub.profile} />
          {tier === 1 ? (
            <>
              <div className="assembly-title">
                <b>可用于合成</b>
                <small>点击查看配方</small>
              </div>
              <div className="assembly-outputs">
                {baseProducts(id).map((target) => (
                  <button key={target.id} onClick={() => setPath([target.id])}>
                    <MaterialIcon id={target.id} />
                    {target.name}
                    <ChevronRight />
                  </button>
                ))}
              </div>
            </>
          ) : (
            <Assembly id={id} hub={hub} inspect={(input) => setPath([...path, input])} />
          )}
        </article>
      </div>
    </section>
  )
}
