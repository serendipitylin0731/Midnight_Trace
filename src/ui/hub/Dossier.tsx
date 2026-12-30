import { useState, type CSSProperties } from 'react'
import { Network, ChevronRight, Check, LockKeyhole, ArrowRight, Layers } from 'lucide-react'
import { abilities, skillChoices, unlockLevels } from '../../game/abilities'
import { pairingByOrg, linkDetail } from '../../game/links'
import { roleIds, roles, organizations, teams } from '../../game/roles'
import { Dialog, Face } from '../shared'
import { sound } from '../sfx'
import type { HubState } from './Kit'
import { daysToTrade, todayChips, trainingPlan } from './heroes'
import type { Material } from './materials'
import { UpgradeCosts } from './UpgradeCosts'
import type { Profile } from './progress'

export const panels = ['战术技能', '组织搭档', '培养计划'] as const
export type PanelName = (typeof panels)[number]
type Props = { profile: Profile; id: string }
export function TeamLinks({ hub, id, visit }: { hub: HubState; id: string; visit: (i: string) => void }) {
  const { side, org, name } = roles[id]
  const { units } = hub.profile.heroes
  const unit = units[id]
  const copies = unit?.copies ?? 0
  const bonds = unit?.bonds ?? []
  const [choice, choose] = useState(teams[side].find((k) => k !== org)!)
  const [confirm, ask] = useState<number>()
  const partners = roleIds(side).filter((p) => p !== id && roles[p].org === choice)
  const selected = pairingByOrg(id, choice)!
  const active = bonds.includes(choice)
  const days = daysToTrade(id, hub.profile.day.key)
  const canTrade = days === 0 && !hub.profile.day.trades?.includes(id)
  const partnerOrg = organizations[choice]
  function activate() {
    if (!confirm) return
    const { award } = hub.apply({ type: 'activateBond', id, org: choice, previous: confirm })
    ask(undefined)
    if (award) sound('card', hub.soundOn)
    else hub.note('同名卡数量或激活状态已变化，请重新选择')
  }
  return (
    <>
      <div className="bond-summary">
        <b title={organizations[org].motto}>
          <Network size={17} />
          {organizations[org].name}
        </b>
        <span>
          已激活{' '}
          <strong>
            {bonds.length} / {teams[side].length}
          </strong>
        </span>
        <span>
          <Layers size={14} />
          {name}同名卡 <strong>×{copies}</strong>
        </span>
      </div>
      <div className="bond-options" role="group" aria-label="选择下一席的组织">
        {teams[side].map((k) => {
          const bond = pairingByOrg(id, k)!
          const unlocked = bonds.includes(k)
          return (
            <button
              key={k}
              data-bond={k}
              data-active={unlocked}
              title={linkDetail(bond)}
              aria-pressed={k === choice}
              style={{ '--bond': organizations[k].color } as CSSProperties}
              onClick={() => choose(k)}
            >
              <span>{organizations[k].name}</span>
              <b>{bond.name}</b>
              <small>
                {unlocked ? <Check /> : <LockKeyhole />}
                {unlocked ? '已激活' : '未激活'}
              </small>
            </button>
          )
        })}
      </div>
      <section
        className="bond-detail"
        aria-live="polite"
        style={{ '--bond': partnerOrg.color } as CSSProperties}
      >
        <div className="bond-route">
          <b>{selected.name}</b>
          {name} <ArrowRight size={14} /> {partnerOrg.name}
        </div>
        <p>{linkDetail(selected)}</p>
        <div className="bond-action">
          {active ? (
            <strong>
              <Check size={16} />
              已永久激活
            </strong>
          ) : (
            <>
              <span>
                {unit ? '消耗 ' + name + '同名卡 ×1' : '请先获得' + name}
                {!unit && !!days && ' · ' + days + ' 天后可兑换'}
              </span>
              {copies > 0 ? (
                <button className="signal-btn" data-activate-bond={choice} onClick={() => ask(copies)}>
                  激活特性
                </button>
              ) : !canTrade ? (
                <button className="metal-btn" onClick={() => hub.go('draw')}>
                  前往招募 <ChevronRight size={14} />
                </button>
              ) : (
                <button className="metal-btn" data-bond-trade onClick={() => hub.go('shop', 'trade@' + id)}>
                  {unit ? '兑换同名卡' : '兑换特员'} <ChevronRight size={14} />
                </button>
              )}
            </>
          )}
        </div>
      </section>
      <p className="bond-rule">
        激活后，仅当同队下一席属于{partnerOrg.name}时，{name}
        才会触发此特性。末席与首席相连，搭档的特性需另行激活。
      </p>
      <div className="data-toolbar">
        <b>可搭配成员</b>
        <span>选择头像查看档案</span>
      </div>
      <div className="bond-partners">
        {partners.map((p) => (
          <button key={p} onClick={() => visit(p)}>
            <Face id={p} />
            <strong>{roles[p].name}</strong>
            <small data-locked={!units[p] || undefined}>
              {units[p] ? 'Lv.' + units[p]?.level : '未拥有'}
            </small>
          </button>
        ))}
      </div>
      {confirm !== undefined && (
        <Dialog title="激活搭档特性" close={() => ask(undefined)}>
          <div className="scroll-inner bond-confirm">
            <div className="bond-route">
              <Face id={id} />
              <b>{name}</b>
              <ArrowRight size={16} />
              {partnerOrg.name}
            </div>
            <p>
              <strong>{selected.name}</strong>　{linkDetail(selected)}
            </p>
            <p>
              本次仅为{name}永久激活此特性。下一席须为{partnerOrg.name}成员。
            </p>
            <b>
              消耗{name}同名卡 ×1　剩余 {confirm - 1} 张
            </b>
          </div>
          <div className="dialog-foot">
            <button className="link-btn" onClick={() => ask(undefined)}>
              取消
            </button>
            <button className="primary" data-confirm-bond={choice} onClick={activate}>
              确认激活
            </button>
          </div>
        </Dialog>
      )}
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
        <p className="field-note">已满级 · 同名卡仍可激活搭档特性、换取特员兑换券或在背包调货。</p>
      ) : (
        <>
          <p>
            {unit ? '从 Lv.' + level : '首次招募后从 Lv.1'} 到 Lv.{goal} 的累计消耗
          </p>
          <div className="growth-plan">
            <UpgradeCosts key={goal} profile={profile} cost={cost} inspect={inspect} />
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
          也可通过主线三星首通获取。
        </p>
      </section>
    </>
  )
}
