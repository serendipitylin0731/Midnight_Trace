import { useState } from 'react'
import { Boxes, Route } from 'lucide-react'
import type { BoardMap } from '../game/types'
import { scaleOf } from '../maps/catalog'
import { dropProfile, materialRolls } from './hub/drops'
import { branches, materialById, materialKey, tierNames } from './hub/materials'
import { MaterialIcon } from './hub/Resources'
import './dropTable.css'

export function DropToggle({ open, toggle }: { open: boolean; toggle: () => void }) {
  return (
    <button className="drop-toggle" aria-pressed={open} onClick={toggle}>
      {open ? <Route /> : <Boxes />}
      {open ? '查看线路' : '材料掉落'}
    </button>
  )
}
export function DropTable({ map }: { map: BoardMap }) {
  const { rows, tiers } = dropProfile(map)
  const size = materialRolls[scaleOf(map)]
  const [tier, choose] = useState<1 | 2 | 3>(1)
  return (
    <section className="map-drops" aria-label={map.title + '材料概率'}>
      <div className="yield-heading">
        <b>自由对局</b>
        <span>
          胜 {size + 2} 次 · 平局或同屏双方 {size + 1} 次 · 负 {size} 次
        </span>
      </div>
      <div className="yield-tiers" role="group" aria-label="材料阶位">
        {([1, 2, 3] as const).map((t) => (
          <button key={t} data-drop-tier={t} aria-pressed={tier === t} onClick={() => choose(t)}>
            {tierNames[t - 1]} 阶　{tiers[t - 1]}%
          </button>
        ))}
      </div>
      <div className="yield-grid">
        {rows.map(({ type, chance }) => {
          const id = materialKey(type, tier)
          return (
            <div key={type} data-drop={id}>
              <MaterialIcon id={id} />
              <strong>{materialById[id].name}</strong>
              <b style={{ color: branches[type].color }}>{(chance * tiers[tier - 1]) / 100}%</b>
            </div>
          )
        })}
      </div>
      <small>每次独立抽取一件，表内已计入阶位概率。Ⅳ 阶可在背包合成。</small>
    </section>
  )
}
