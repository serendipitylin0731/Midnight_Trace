import { ArrowUpRight, Check, CheckCircle2, Circle, Ticket, TicketCheck } from 'lucide-react'
import { useState } from 'react'
import type { BoardMap, GameState, Player, Side } from '../game/types'
import { cityBoard, modes } from '../maps/catalog'
import type { Footage } from './review'
import { contracts, localContract, progress, directions, type Contract } from './contracts'
import { lineName } from '../game/rail'
import { pad, teamName } from './shared'
import './commissions.css'

function conditions(c: Contract) {
  return c.goals.map((g) => g.text).join(' · ')
}
function title(c: Contract) {
  return [cityBoard(c.city, 'full').name, c.mode ? modes[c.mode].name : '任意赛制', teamName[c.side]].join(
    ' · ',
  )
}

export function Commissions({ collected, play }: { collected: string[]; play: (id: string) => void }) {
  const [side, select] = useState<Side>('runner')
  return (
    <>
      <div className="job-intro">
        <p>用同一名角色在一局内达成两项目标，结算时领取纪念车票。点车票可预选城市、赛制和阵营。</p>
        <div className="segments">
          {(['runner', 'hunter'] as const).map((id) => (
            <button
              type="button"
              key={id}
              className={side === id ? 'on' : ''}
              aria-pressed={side === id}
              onClick={() => select(id)}
            >
              {teamName[id]}
            </button>
          ))}
        </div>
      </div>
      <div className={'job-list ' + side}>
        {contracts
          .filter((c) => c.side === side)
          .map((c, i) => {
            const completed = collected.includes(c.id)
            return (
              <button
                key={c.id}
                className={completed ? 'sealed' : ''}
                onClick={() => play(c.id)}
                aria-label={title(c) + ' ' + c.name + (completed ? ' 已收藏' : '') + ' 前往配置'}
              >
                <span className="job-code">
                  {completed ? <TicketCheck size={20} /> : <Ticket size={20} />}
                  <b>{pad(i + 1)}</b>
                </span>
                <span>
                  <small>
                    {cityBoard(c.city, 'full').name}　{c.mode ? modes[c.mode].name : '任意赛制'}
                  </small>
                  <b>
                    {c.name} {completed && <em>已收藏</em>}
                  </b>
                  <small>{conditions(c)}</small>
                </span>
                <ArrowUpRight size={14} />
              </button>
            )
          })}
      </div>
    </>
  )
}
export function EarnedTickets({ tickets }: { tickets: string[] }) {
  return (
    <>
      {contracts
        .filter((c) => tickets.includes(c.id))
        .map((c) => (
          <div className={'job-strip earned ' + c.side} key={c.id}>
            <TicketCheck size={24} />
            <div>
              <b>委托达成 · {c.name}</b>
              <small>{conditions(c)}</small>
            </div>
            <em>已存入护照</em>
          </div>
        ))}
    </>
  )
}
export function PersonalCommission({
  s,
  p,
  history,
  tickets,
  choose,
}: {
  s: GameState
  p: Player
  history?: Footage
  tickets: string[]
  choose: (name: string) => void
}) {
  const c = localContract(s.map, p.side)
  if (!c) return null
  const { active, marks, completed } = progress(c, s, p, history)
  if (!active) return null
  const sealed = tickets.includes(c.id)
  const goal = c.goals.find((g, i) => !marks[i].done && g.services)
  const tip =
    goal && !p.captured && !p.escaped && !s.winner ? directions(s.map, p, s.settings.transfer, goal) : null
  return (
    <div className={'job-strip ' + c.side}>
      <Ticket size={20} />
      <div>
        <b>城市委托 · {c.name}</b>
        <div className="job-progress">
          {marks.map((m) => (
            <span key={m.text} className={m.done ? 'done' : ''}>
              {m.done ? <CheckCircle2 size={12} /> : <Circle size={12} />}
              {m.text}
              {!m.done && m.target > 1 ? ' (' + m.value + '/' + m.target + ')' : ''}
            </span>
          ))}
        </div>
        {tip &&
          (tip.here ? (
            <small>本站可乘{lineName(tip.here, s.map)}，请至少乘坐一站。</small>
          ) : (
            <div className="job-pointers">
              标记沿线站
              {tip.options.map(({ to, trip }) => (
                <button key={to} onClick={() => choose(to)}>
                  {to} · {trip!.cost} 点<ArrowUpRight size={11} />
                </button>
              ))}
            </div>
          ))}
      </div>
      <em>{sealed ? '已收藏' : completed ? '待结算' : '个人进度'}</em>
    </div>
  )
}
export function PreviewCommission({
  map,
  humans,
  request,
  tickets,
}: {
  map: BoardMap
  humans: string[]
  request?: Contract
  tickets: string[]
}) {
  const ids = contracts.filter((c) =>
    request
      ? c === request
      : localContract(map, c.side) === c &&
        (!c.mode || c.mode === map.mode) &&
        humans.some((h) => h.startsWith(c.side)),
  )
  return (
    <>
      {ids.map((c) => {
        const here = localContract(map, c.side) === c && (!c.mode || c.mode === map.mode)
        const playing = humans.some((h) => h.startsWith(c.side))
        return (
          <div key={c.id} className={'job-strip ' + c.side + (!here || !playing ? ' inactive' : '')}>
            <Ticket size={21} />
            <div>
              <b>
                {teamName[c.side]}委托 · {c.name}
              </b>
              <small>{conditions(c)}</small>
              {!here ? (
                <small>此委托需要 {title(c)}</small>
              ) : !playing ? (
                <small>请在阵容中亲自控制一位{teamName[c.side]}</small>
              ) : null}
            </div>
            {here && playing && (
              <em>
                <Check size={13} />
                {tickets.includes(c.id) ? '已收藏' : '自动追踪'}
              </em>
            )}
          </div>
        )
      })}
    </>
  )
}
