import { ArrowUpRight, Check, CheckCircle2, Circle, LockKeyhole, Ticket, TicketCheck } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import type { BoardMap, GameState, Player, Side } from '../game/types'
import { cityBoard, modes } from '../maps/catalog'
import type { Footage } from './review'
import { contracts, localContract, progress, directions, type Contract } from './contracts'
import { lineName } from '../game/rail'
import { pad, teamName } from './shared'
import { asset } from './assets'
import { cityScene } from './hub/cities'
import { FactionMark } from './Look'
import './commissions.css'
import './ticketAlbum.css'

function conditions(c: Contract) {
  return c.goals.map((g) => g.text).join(' · ')
}
function title(c: Contract) {
  return [cityBoard(c.city).title, c.mode ? modes[c.mode].name : '本城规则', teamName[c.side]].join(' · ')
}

interface TicketProps {
  collected: string[]
  play: (id: string) => void
}

const filters = ['全部', '已收藏', '未获得'] as const

// The serial belongs to the original pair of city commissions, not a slot in
// the filtered view. No duplicate inventory entries or separate unlock state.
const album = contracts.map((contract, i) => ({
  ...contract,
  code: pad(i + 1),
  mapTitle: cityBoard(contract.city).title,
}))

export function TicketAlbum({ collected, play }: TicketProps) {
  const [filter, select] = useState<(typeof filters)[number]>('全部')
  const [id, pick] = useState(collected[0])
  const visible = album.filter((c) => filter === '全部' || collected.includes(c.id) === (filter === '已收藏'))
  const current = visible.find((c) => c.id === id) ?? visible[0]
  const active = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    active.current?.scrollIntoView({ block: 'nearest' })
  }, [current?.id, filter])
  const acquired = current && collected.includes(current.id)
  return (
    <section className="ticket-album" aria-label="纪念票册">
      <div className="album-index">
        <div className="album-filter segments">
          {filters.map((label) => (
            <button
              key={label}
              aria-pressed={label === filter}
              className={label === filter ? 'on' : ''}
              onClick={() => select(label)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="album-grid">
          {visible.map((c) => {
            const own = collected.includes(c.id)
            return (
              <button
                key={c.id}
                className={'album-stub ' + c.side}
                data-ticket={c.id}
                data-collected={own}
                ref={c === current ? active : null}
                aria-pressed={c === current}
                aria-label={[c.mapTitle, teamName[c.side], c.name, own ? '已收藏' : '未获得'].join(' · ')}
                onClick={() => pick(c.id)}
              >
                <span>
                  <FactionMark side={c.side} />
                  <b>{c.code}</b>
                </span>
                <span>
                  <small>{c.mapTitle}</small>
                  <strong>{c.name}</strong>
                </span>
                {own ? <TicketCheck size={15} /> : <LockKeyhole size={13} />}
              </button>
            )
          })}
          {!current && (
            <p>{filter === '已收藏' ? '完成城市委托，即可点亮第一张纪念票。' : '全部纪念票均已入册。'}</p>
          )}
        </div>
      </div>
      {current ? (
        <div className="album-preview" data-collected={acquired} aria-live="polite">
          <article className={'album-ticket ' + current.side}>
            <img key={current.city} src={asset(cityScene(current.city).file)} alt="" />
            <div>
              <span>
                <FactionMark side={current.side} />
                {teamName[current.side]}　/　{current.mapTitle}
              </span>
              <strong>{current.name}</strong>
              <span>
                {acquired ? <TicketCheck size={16} /> : <LockKeyhole size={14} />}
                {acquired ? '已收藏' : '未获得'}
              </span>
            </div>
            <aside aria-hidden>
              <b>NO. {current.code}</b>
              <i />
              <Ticket size={21} />
            </aside>
          </article>
          <div className="album-goals">
            <b>城市委托 · {current.mode ? modes[current.mode].name : '本城规则'}</b>
            <small>同一名特员在一局内完成</small>
            {current.goals.map((goal, i) => (
              <span key={goal.text}>
                <i>{i + 1}</i>
                {goal.text}
              </span>
            ))}
          </div>
          <button className="primary" onClick={() => play(current.id)}>
            {acquired ? '重温委托' : '前往委托'} <ArrowUpRight size={17} />
          </button>
        </div>
      ) : (
        <div className="album-complete">
          <TicketCheck size={48} />
          <b>
            已收藏 {collected.length} / {album.length}
          </b>
          <button className="secondary" onClick={() => select('全部')}>
            查看全部纪念票
          </button>
        </div>
      )}
    </section>
  )
}

export function Commissions({ collected, play }: TicketProps) {
  const [side, select] = useState<Side>('runner')
  return (
    <>
      <div className="job-intro">
        <p>用同一名特员在一局内达成两项目标，结算时领取纪念车票。点车票可预选地图和阵营。</p>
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
                    {cityBoard(c.city).title}　{c.mode ? modes[c.mode].name : '本城规则'}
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
