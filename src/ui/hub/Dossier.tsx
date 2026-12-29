import { useState, type ReactNode } from 'react'
import { BookOpenText, Cpu, Layers3, Network, ChevronRight, Check } from 'lucide-react'
import { abilities, skillChoices, unlockLevels } from '../../game/abilities'
import { pairing, linkDetail } from '../../game/links'
import { roleIds, roles, organizations, teams } from '../../game/roles'
import { Face } from '../shared'
import { todayChips, trainingPlan } from './heroes'
import { materialById, stockEntries, type Material } from './materials'
import { MaterialIcon, Coin } from './Resources'
import { currencies } from './store'
import type { Profile } from './progress'

export const panels = ['战术技能', '组织搭档', '培养计划'] as const
export type PanelName = (typeof panels)[number]
type Props = { profile: Profile; id: string }
export function TeamLinks({ profile, id, visit }: Props & { visit: (i: string) => void }) {
  const { side, org } = roles[id]
  const [choice, choose] = useState(teams[side].find((k) => k !== org)!)
  const partners = roleIds(side).filter((p) => p !== id && roles[p].org === choice)
  return (
    <>
      <div className="data-toolbar">
        <b>
          <Network size={17} />
          {organizations[org].name}
        </b>
        <span>{organizations[org].motto}</span>
      </div>
      <p>同队座次决定联动。这里展示你和下一席的组合，末席与第一席相连。</p>
      <div className="bond-options">
        {teams[side].map((k) => {
          const partner = roleIds(side).find((p) => p !== id && roles[p].org === k)!
          const bond = pairing(id, partner)!
          return (
            <button key={k} aria-pressed={k === choice} onClick={() => choose(k)}>
              <span style={{ color: organizations[k].color }}>{organizations[k].name}</span>
              <b>{bond.name}</b>
              <span>{linkDetail(bond)}</span>
              <ChevronRight size={15} />
            </button>
          )
        })}
      </div>
      <div className="data-toolbar">
        <b>可搭配成员</b>
        <span>选择头像查看档案</span>
      </div>
      <div className="bond-partners">
        {partners.map((p) => (
          <button key={p} onClick={() => visit(p)}>
            <Face id={p} />
            <strong>{roles[p].name}</strong>
            <small>{profile.heroes.units[p] ? 'Lv.' + profile.heroes.units[p]?.level : '未拥有'}</small>
          </button>
        ))}
      </div>
    </>
  )
}

export function Development({
  profile,
  id,
  help,
  inspect,
}: Props & { help: () => void; inspect: (id: Material) => void }) {
  const h = profile.heroes,
    unit = h.units[id]
  const [aim, choose] = useState(5)
  const level = unit?.level ?? 1
  const goal = Math.min(5, Math.max(aim, level + 1))

  const { cost } = trainingPlan(h, id, goal)
  const choices = skillChoices(id),
    levels = unlockLevels(id)
  const resources: [string, ReactNode, number, number, Material?][] = [
    [roles[id].name + '同名卡', <Layers3 size={16} />, unit?.copies ?? 0, cost.copies],
    [currencies.coins, <Coin />, h.coins, cost.coins],
    ['训练手册', <BookOpenText size={16} />, h.manuals, cost.manuals],
    ['进阶芯片', <Cpu size={16} />, h.chips, cost.chips],
  ]
  for (const [key, n] of stockEntries(cost.stock)) {
    resources.push([materialById[key].name, <MaterialIcon id={key} />, h.stock[key] ?? 0, n, key])
  }
  const today = todayChips(profile.day.stats.openGames)
  return (
    <>
      <div className="data-toolbar">
        <b>目标等级</b>
        <button onClick={help}>
          材料来源 <ChevronRight size={14} />
        </button>
      </div>
      <div className="grade-goals">
        {[1, 2, 3, 4, 5].map((lv) => {
          const skill = choices[levels.indexOf(lv)]
          return (
            <button key={lv} disabled={lv <= level} aria-pressed={lv === goal} onClick={() => choose(lv)}>
              <strong>
                Lv.{lv}
                {unit && lv <= level && <Check size={12} />}
              </strong>
              {skill ? abilities[skill].name : '补给 +1'}
            </button>
          )
        })}
      </div>
      {level === 5 ? (
        <p className="field-note">已满级 · 多余的同名卡自动转为手册和芯片。</p>
      ) : (
        <>
          <p>
            {unit ? '从 Lv.' + level : '首次招募后从 Lv.1'} 到 Lv.{goal} 的累计消耗
          </p>
          <div className="growth-plan">
            {resources.map(([name, icon, n, required, material]) => (
              <div key={name}>
                <strong>
                  {icon}
                  {material ? (
                    <button
                      className="material-source"
                      data-part={material}
                      onClick={() => inspect(material)}
                    >
                      {name} <ChevronRight size={13} />
                    </button>
                  ) : (
                    name
                  )}
                </strong>
                <div>
                  <b>
                    {n} / {required}
                  </b>
                  <div>
                    <i style={{ width: Math.min(1, n / required) * 100 + '%' }} />
                  </div>
                </div>
                <span className={n < required ? 'shortage' : 'enough'}>
                  {n < required ? '缺 ' + (required - n) : '已齐'}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
      <section className="supply-note">
        <b>专精补给</b>
        <p>
          每升一级，自由对局结算额外获得一件对应的一阶材料。多人轮流时，按玩家操控的最高等级特员结算一次。
        </p>
        <p className="chip-calendar">
          {today.next ? '今天下一场自由对局还可领 ' + today.next + ' 枚进阶芯片。' : '今天的对局芯片已领完。'}
          也可通过主线首通获取。
        </p>
      </section>
    </>
  )
}
