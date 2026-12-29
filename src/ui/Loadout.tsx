import { reachLabel } from '../game/sight'
import { hasBond, knownSkills, permittedSkill, pool, ownedFirst, type Roster } from '../game/availability'
import { Showcase } from './Showcase'
import { CurrentEffects } from './TurnDetails'
import { packages } from '../game/supplies'
import { cards } from '../game/cards'
import { useRef, useState } from 'react'
import {
  ArrowRight,
  Check,
  ChevronLeft,
  Dices,
  Link2,
  LockKeyhole,
  Shuffle,
  Sparkles,
  Zap,
} from 'lucide-react'
import { roles, organizations, roleIds, teams } from '../game/roles'
import { abilities, skillChoices, skillType, unlockLevels, skillBlock } from '../game/abilities'
import { pairing, linkDetail, linkNames } from '../game/links'
import type { BoardMap, GameState, Player, Settings } from '../game/types'
import { seats } from './session'
import { Dialog, Face, Lines, teamColor, teamName } from './shared'
import './loadout.css'

type Seat = ReturnType<typeof seats>[number]
export function Stock({ role }: { role: string }) {
  const org = roles[role].org
  return (
    <details className="stock-preview">
      <summary>组织补给 · 第 3、7、11… 轮</summary>
      <p>掷骰后随机补一张未持有的道具，手牌满则下次行动点 +1。</p>
      {packages[org].map((id) => (
        <div key={id}>
          <b style={{ color: organizations[org].color }}>{cards[id].name}</b> {cards[id].desc}
        </div>
      ))}
    </details>
  )
}

export function CharacterTraits({
  p,
  map,
  showBond = true,
}: {
  map: BoardMap
  p: Pick<Player, 'role' | 'ability' | 'partner' | 'bondUnlocked'>
  showBond?: boolean
}) {
  const hero = roles[p.role],
    org = organizations[hero.org],
    bond = pairing(p.role, p.partner),
    ability = abilities[p.ability]
  return (
    <div className="traits">
      <b style={{ color: org.color }}>
        {org.name} · {hero.skill}
      </b>
      <p>{hero.desc}</p>
      <b>{reachLabel(p.role, map)}</b>
      <p>
        {hero.side === 'hunter'
          ? '近距只显示信号有无，投放限制圆心和监听中心。'
          : '始终看见巡轨署全员，近距可发现敌方陷阱。'}
      </p>
      <b>
        <Zap size={14} />
        {ability.name} · 主动 · 冷却 {ability.cooldown} 轮
      </b>
      <p>{ability.desc}</p>
      {showBond && bond && (
        <>
          <b data-unlocked={!!p.bondUnlocked}>
            {p.bondUnlocked ? <Link2 size={15} /> : <LockKeyhole size={15} />}
            {bond.name} · {p.bondUnlocked ? '已激活' : '未激活'}
          </b>
          <p>
            搭档 {roles[p.partner].name} · {linkNames(bond)}。
            {p.bondUnlocked ? linkDetail(bond) : '本局不触发联动。'}
          </p>
        </>
      )}
      <Stock role={p.role} />
    </div>
  )
}

export function Loadout({
  units,
  map,
  seat,
  settings,
  close,
  change,
}: {
  units: Roster
  map: BoardMap
  seat: Seat
  settings: Settings
  close: () => void
  change: (v: Partial<Settings>) => void
}) {
  const { side, index } = seat
  const main = useRef<HTMLDivElement>(null)
  const detail = useRef<HTMLElement>(null)
  function showSection(equipment: boolean) {
    if (!matchMedia('(max-width: 790px)').matches) return
    requestAnimationFrame(() => {
      if (!main.current || !detail.current) return
      const el = main.current
      const start =
        detail.current.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 6
      el.scrollTo({
        top: equipment ? start : 0,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      })
      el.querySelector<HTMLButtonElement>(equipment ? '.ability-options .on' : '.cast-grid .on')?.focus({
        preventScroll: true,
      })
    })
  }
  const [role, pick] = useState(seat.role)
  const [skill, equip] = useState(permittedSkill(units, role, settings.abilities?.[seat.id]))
  const list = seats(settings).filter((p) => p.side === side)
  const [group, filter] = useState('')
  const hero = roles[role],
    org = organizations[hero.org]
  const other = list.find((p) => p.role === role && p.id !== seat.id)
  const roster = roleIds(side)
  const available = pool(side, units)
  const known = knownSkills(role, units)
  const team = teams[side]
  const byOrg = team.flatMap((k) => roster.filter((id) => roles[id].org === k)).sort(ownedFirst(units))
  const after = list.map((p) => (p.id === seat.id ? role : p.id === other?.id ? seat.role : p.role))
  const partner = after[(index + 1) % list.length]
  const bond = pairing(role, partner)!
  const unlocked = hasBond(units, role, partner)
  const last = after[(index + list.length - 1) % list.length]
  const back = pairing(last, role)!
  function choose(id: string) {
    if (!units[id]) return
    pick(id)
    showSection(true)
    const slot = list.find((p) => p.role === id)
    equip(permittedSkill(units, id, slot ? settings.abilities?.[slot.id] : undefined))
  }
  function confirm() {
    if (!known.includes(skill)) return
    const key = side === 'runner' ? 'runnerRoles' : 'hunterRoles'
    const all = settings[key] ?? roster
    const order = Array.from(new Set([...after, ...all, ...roster]))
    const picked = { ...settings.abilities, [seat.id]: skill }
    if (other) picked[other.id] = permittedSkill(units, seat.role, settings.abilities?.[seat.id])
    change({ [key]: order, abilities: picked })
  }
  return (
    <Dialog title={teamName[side] + ' ' + (index + 1) + ' · 选择特员和技能'} close={close} wide>
      <div ref={main} className={'scroll-inner assign ' + side}>
        <section>
          <div className="filter-org">
            <button className={!group ? 'on' : ''} onClick={() => filter('')}>
              全部
            </button>
            {team.map((k) => (
              <button
                key={k}
                onClick={() => filter(k === group ? '' : k)}
                className={group === k ? 'on' : ''}
              >
                {organizations[k].name}
              </button>
            ))}
          </div>
          <div className="cast-grid">
            {byOrg
              .filter((id) => !group || roles[id].org === group)
              .map((id) => {
                const at = list.find((p) => p.role === id)
                return (
                  <button
                    key={id}
                    data-cast={id}
                    className={id === role ? 'on' : ''}
                    disabled={!units[id]}
                    title={units[id] ? 'Lv.' + units[id]!.level : '前往特员池招募'}
                    aria-label={(units[id] ? '选择' : '未招募') + roles[id].name}
                    onClick={() => choose(id)}
                    aria-pressed={id === role}
                  >
                    <Face id={id} />
                    <span>{roles[id].name}</span>
                    {!units[id] && (
                      <i>
                        <LockKeyhole size={11} />
                      </i>
                    )}
                    {at && <i>{at.index + 1}</i>}
                  </button>
                )
              })}
          </div>
          <button
            className="link-btn pick-random"
            onClick={() => {
              filter('')
              choose(available[Math.floor(Math.random() * available.length)])
            }}
          >
            <Dices size={15} />
            随机挑选
          </button>
        </section>
        <section ref={detail} className="equip-detail">
          <button className="return-grid" onClick={() => showSection(false)}>
            <ChevronLeft size={16} />
            返回特员列表
          </button>
          <div className="equip-hero" style={{ color: org.color }}>
            <Face id={role} />
            <div>
              <small>
                {hero.rank} · {org.name} · Lv.{units[role]?.level}
              </small>
              <h2>{hero.name}</h2>
              <span>{org.motto}</span>
            </div>
            <Showcase role={role} />
          </div>
          <p className="trait-preview">
            <b style={{ color: teamColor[side] }}>{hero.skill} · 被动</b>　{hero.desc}{' '}
            <strong className="trait-distance">{reachLabel(role, map)}</strong>
          </p>
          <h4>
            <Zap size={16} /> 主动技能{' '}
            <small>
              解锁 {known.length} / {skillChoices(role).length} · 选一项带入
            </small>
          </h4>
          <div className="ability-options">
            {skillChoices(role).map((id, i) => {
              const a = abilities[id]
              return (
                <button
                  key={id}
                  data-ability={id}
                  disabled={!known.includes(id)}
                  onClick={() => equip(id)}
                  aria-pressed={skill === id}
                  className={skill === id ? 'on' : ''}
                >
                  <b>
                    {a.name}{' '}
                    <em>
                      {!known.includes(id) ? (
                        <>
                          <LockKeyhole size={11} />
                          {unlockLevels(role)[i]} 级解锁
                        </>
                      ) : (
                        skillType(role, id)
                      )}{' '}
                      · {a.cooldown} 轮
                    </em>
                    {skill === id && <Check size={15} />}
                  </b>
                  <span>{a.desc}</span>
                </button>
              )
            })}
          </div>
          <div className="link-preview">
            <b data-unlocked={unlocked}>
              {unlocked ? <Link2 size={16} /> : <LockKeyhole size={16} />}
              {bond.name} · {unlocked ? '已激活' : '未激活'}
              <small>
                {hero.name} × {roles[partner].name}
              </small>
            </b>
            <p>
              {!unlocked && '激活后，'}
              {linkDetail(bond)}
            </p>
            <span>
              上家 {roles[last].name} · {back.name} · {hasBond(units, last, role) ? '已激活' : '未激活'}
            </span>
          </div>
          <Stock role={role} />
        </section>
      </div>
      <div className="dialog-foot">
        <button className="link-btn" onClick={close}>
          <ChevronLeft size={16} />
          返回阵容
        </button>
        <button className="primary" onClick={confirm}>
          {other ? (
            <>
              <Shuffle size={16} />与 {other.index + 1} 号对调
            </>
          ) : (
            '确认装配'
          )}
          <ArrowRight size={16} />
        </button>
      </div>
    </Dialog>
  )
}

export function SkillBar({
  s,
  p,
  human,
  cast,
  open,
  show,
}: {
  s: GameState
  p: Player
  human: boolean
  cast: () => void
  open: boolean
  show: (value: boolean) => void
}) {
  const a = abilities[p.ability]
  const blocked = s.winner
    ? '对局已结束'
    : p.escaped || p.captured
      ? '特员已离场'
      : human
        ? skillBlock(s)
        : '等待自己的回合'
  const now = human && s.phase === 'move'
  const active = now && s.cast
  const cooldown = Math.max(0, p.ready - s.round)
  const label = active
    ? '已发动'
    : cooldown
      ? s.round === 1 && p.ready === 2
        ? '第 2 轮就绪'
        : '冷却 ' + cooldown + ' 轮'
      : !now
        ? '主动技能'
        : blocked
          ? '查看条件'
          : '可发动'
  const status = p.escaped ? '已撤离' : p.captured ? '被捕' : p.station
  return (
    <>
      <button
        className={'skill-launch' + (!blocked ? ' ready' : '')}
        onClick={() => show(true)}
        title={a.desc}
        aria-label={a.name + ' · ' + label}
        aria-haspopup="dialog"
      >
        <span className="skill-gem">
          <Sparkles size={20} />
        </span>
        <b>{a.name}</b>
        <span>{label}</span>
      </button>
      {open && (
        <Dialog title={roles[p.role].name + ' · 技能与状态'} close={() => show(false)} wide>
          <div className="scroll-inner field-dossier">
            <section>
              <div className="dossier-seat">
                <Face id={p.role} />
                <div>
                  <small>{p.name}</small>
                  <strong>{status}</strong>
                  {!p.captured && !p.escaped && <Lines state={s} name={p.station} active={p.line} />}
                </div>
              </div>
              <CurrentEffects s={s} p={p} />
            </section>
            <CharacterTraits p={p} map={s.map} />
          </div>
          <div className="dialog-foot">
            <small>{blocked || '不占用道具次数'}</small>
            <button
              className="primary"
              disabled={!!blocked}
              onClick={() => {
                show(false)
                cast()
              }}
            >
              发动{a.name}
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}
