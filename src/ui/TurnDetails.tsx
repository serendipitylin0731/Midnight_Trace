import { ArrowRight, ChevronRight, Dices, Route, Sparkles, Timer, MapPinned } from 'lucide-react'
import type { GameState, Move, Player } from '../game/types'
import { abilities } from '../game/abilities'
import { cards } from '../game/cards'
import { watchedBy, localSignals, reachFor } from '../game/sight'
import { turnSweep } from '../game/intel'
import { onBoard } from '../game/score'
import { actionFacts } from './actionFacts'
import { Dialog, ItemArt } from './shared'
import { IncidentArt } from './Illustrations'
import { lineName } from '../maps/catalog'
import { noteForMove } from './Departures'
import './turnDetails.css'

type Facts = NonNullable<ReturnType<typeof actionFacts>>

function Conditions({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null
  return (
    <section>
      <h4>{title}</h4>
      <ul>
        {items.map((n, i) => (
          <li key={i}>{n}</li>
        ))}
      </ul>
    </section>
  )
}

export function sightSummary(s: GameState, p: Player) {
  const nearby = localSignals(s, p).length
  if (!onBoard(p)) return { nearby, visible: false, vision: '已离场' }
  if (p.side === 'hunter') {
    const range = reachFor(p.role, s.map)
    return { nearby, visible: true, vision: '视野 ' + range.sight + ' · 投放 ' + range.cast }
  }
  const publicPosition = p.revealed
  const visible = publicPosition || (!p.hidden && watchedBy(s, p.station).length > 0)
  return {
    nearby,
    visible,
    vision: publicPosition ? '位置已公开' : p.hidden ? '隐身中' : visible ? '近距可见' : '位置隐蔽',
  }
}

// Only use for the viewing seat. During an AI turn the player's own persistent
// effects remain visible, while the actor's private roll and inventory do not.
export function CurrentEffects({ s, p }: { s: GameState; p: Player }) {
  const facts = actionFacts(s, p.id)
  const cooldown = Math.max(0, p.ready - s.round)
  const status: string[] = []
  if (onBoard(p)) {
    const { vision, nearby } = sightSummary(s, p)
    if (p.side === 'runner') status.push(vision)
    status.push('视野内 ' + nearby + ' 站有信号')
  }
  if (p.filter) status.push(p.filter === 'heat' ? '热成像待用' : '信号鉴别待用')
  if (facts) {
    if (s.mods.radar)
      status.push(
        turnSweep(s)
          ? '下次保留扫描增幅 +' + Math.min(3, p.signal + s.mods.radar)
          : '本次扫描增幅 +' + Math.min(5, s.mods.radar),
      )
    if (s.mods.double) status.push('到站后投放假信号')
  } else {
    if (p.shield) status.push('护盾可抵挡一次负面效果')
    if (p.bonus) status.push('下次行动点 ' + (p.bonus > 0 ? '+' : '') + p.bonus)
    if (p.savedPass) status.push('下次免换乘费 ×' + p.savedPass)
    if (p.signal) status.push('下次扫描增幅 +' + p.signal)
    if (p.prepaid) status.push('已预付 ' + p.prepaid + ' 点换乘费')
  }
  return (
    <div className="seat-effects">
      <h3>
        <Timer size={16} />
        {abilities[p.ability].name}
        <span>{cooldown ? '冷却 ' + cooldown + ' 轮' : '冷却完毕'}</span>
      </h3>
      {status.length > 0 && <p>{status.join(' · ')}</p>}
      {facts ? (
        <div className="turn-breakdown">
          <p>
            骰面 {facts.die} 点　可用 {facts.points} 点
          </p>
          <Effects facts={facts} />
          <Conditions title="乘车与换乘" items={facts.travel} />
        </div>
      ) : (
        !status.length && <p>当前无额外效果</p>
      )}
    </div>
  )
}

function Effects({ facts }: { facts: Facts }) {
  const { triggers, played, skill, status, after, notice } = facts
  return (
    <>
      {triggers.length > 0 && (
        <p className="ticket-triggers">
          <Sparkles size={14} />
          本次已触发　{triggers.join(' · ')}
        </p>
      )}
      <Conditions title="当前状态" items={status} />
      <Conditions title="到站时结算" items={after} />
      {skill && (
        <div className="ticket-fact">
          <Sparkles className="ticket-cast" size={21} />
          <div>
            <b>{skill.name} · 已发动</b>
            <p>{skill.desc}</p>
          </div>
        </div>
      )}
      {played.map((card, index) => (
        <div className="ticket-fact" key={index}>
          <ItemArt id={card} />
          <div>
            <b>{cards[card].name} · 已使用</b>
            <p>{cards[card].desc}</p>
          </div>
        </div>
      ))}
      {notice && (
        <div className="ticket-fact">
          <IncidentArt id={notice.id} />
          <div>
            <b>本轮 · {notice.name}</b>
            <p>{notice.desc}</p>
          </div>
        </div>
      )}
    </>
  )
}

function Itinerary({ s, move }: { s: GameState; move: Move }) {
  const p = s.players[s.turn]
  const tags = noteForMove(s, p, move)
  return (
    <section className="fare-ticket">
      <h4>
        <MapPinned size={16} />
        {move.to}
        {move.via && ' · 途经 ' + move.via}
      </h4>
      {tags.length > 0 && (
        <div className="move-tags">
          {tags.map((tag) => (
            <span className={tag.startsWith('预警') ? 'danger-notice' : ''} key={tag}>
              {tag}
            </span>
          ))}
        </div>
      )}
      <ol>
        {move.legs.map((leg, i) => (
          <li key={i}>
            <i style={{ background: s.map.lines.find((line) => line.id === leg.line)?.color }} />
            <div>
              {lineName(leg.line, s.map)} · {leg.from} → {leg.to}
            </div>
            <span>
              {leg.transfer ? '换乘 ' + leg.transfer + ' + ' : ''}乘车 {leg.ride}
            </span>
          </li>
        ))}
      </ol>
      {move.deposit ? (
        <p>待命后共预付 {(p.prepaid ?? 0) + move.deposit} 点，仅抵本站起步换线。</p>
      ) : (
        <p>
          {move.path.length} 站　换乘 {move.transfer} 点　共 {move.cost} 点　余 {s.points - move.cost} 点
        </p>
      )}
    </section>
  )
}

export function TurnDetails({
  s,
  id,
  chosen,
  hint,
  close,
}: {
  s: GameState
  id: string
  chosen: Move | null
  hint: string
  close: () => void
}) {
  const facts = actionFacts(s, id)
  if (!facts) return null
  return (
    <Dialog title={facts.role + ' · 本次行动'} close={close}>
      <div className="scroll-inner turn-breakdown">
        <div className="ticket-value">
          <div>
            <Dices size={17} /> 当前骰面 <b>{facts.die}</b>
          </div>
          <ArrowRight size={16} />
          <div>
            可用行动点 <b>{facts.points}</b>
          </div>
        </div>
        {chosen && <Itinerary s={s} move={chosen} />}
        {!chosen && <p>{hint}</p>}
        <section>
          <h4>
            <Route size={16} /> 乘车与换乘
          </h4>
          <ul>
            {facts.travel.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </section>
        <Effects facts={facts} />
        <p className="ticket-note">
          骰面已计入重掷等调整。行动点还受上次行动、技能、道具和全城事件影响，范围为 1–12 点。
        </p>
      </div>
      <div className="dialog-foot">
        <button className="primary" onClick={close}>
          继续选路 <ChevronRight size={15} />
        </button>
      </div>
    </Dialog>
  )
}
