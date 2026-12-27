import { warningText } from '../game/threat'
import { useMemo, useState } from 'react'
import { ArrowRight, ChevronRight, Footprints, MapPinned, ScanLine, Search, Timer } from 'lucide-react'
import { visibleChances, visiblePlayers, canProbe, legalMoves } from '../game/engine'
import { evidence } from '../game/evidence'
import { needsStamp, willEscape } from '../game/operations'
import { sites } from '../game/stories'
import { roles } from '../game/roles'
import { distance, lineName } from '../game/rail'
import { Dialog, Face, Lines } from './shared'
import type { GameState, Move, Player } from '../game/types'
import './departures.css'

export function noteForMove(s: GameState, p: Player, m: Move) {
  const tags: string[] = []
  if (p.side === 'runner') {
    if (needsStamp(s, p) && m.path.some((n) => s.ops.checkpoints.includes(n))) tags.push('验票')
    if (willEscape(s, p, m)) tags.push('撤离')
    else {
      if (s.exits.includes(m.to)) tags.push('尚未验票')
      const warning = warningText(s, m.to)
      if (warning) tags.push(warning)
    }
  } else {
    const contact = visiblePlayers(s, 'hunter').find((q) => q.side === 'runner' && m.path.includes(q.station))
    if (contact) tags.push('拦截' + roles[contact.role].name)
    if (s.exits.includes(m.to)) tags.push('出口')
  }
  if (m.path.length && visibleChances(s, p.side).includes(m.to))
    tags.push(sites[s.sites[m.to]]?.name ?? '机会站')
  return tags
}
export function Departures({
  s,
  p,
  moves,
  choose,
  close,
}: {
  s: GameState
  p: Player
  moves: Move[]
  choose: (m: Move) => void
  close: () => void
}) {
  const [filter, setFilter] = useState('')
  const [query, setQuery] = useState('')
  const [via, setVia] = useState('')
  // An intermediate station can be occupied by a teammate. It need not be
  // a legal destination. Offer it if any public itinerary can pass through.
  const stops = useMemo(
    () => [...new Set(moves.flatMap((m) => m.path.slice(0, m.cost < s.points ? undefined : -1)))],
    [moves, s.points],
  )
  const trips = useMemo(() => (via ? legalMoves(s, via) : moves), [s, via, moves])
  const list = trips.map((m, i) => ({ m, i, tags: noteForMove(s, p, m) }))
  const rows = list.filter(({ m, tags }) => {
    if (
      filter === '换乘' &&
      !m.deposit &&
      !m.legs.some((l, i) => i > 0 || (p.line !== null && l.line !== p.line))
    )
      return false
    if (filter === '机会' && !tags.some((t) => t.includes('站'))) return false
    if (filter === '关键站' && !tags.some((t) => !t.includes('站'))) return false
    const q = query.trim()
    return (
      !q ||
      m.path.some((n) => n.includes(q)) ||
      m.to.includes(q) ||
      m.legs.some((l) => lineName(l.line, s.map).includes(q) || l.to.includes(q))
    )
  })
  return (
    <Dialog title="可选路线" close={close} wide>
      <div className="journey-toolbar">
        <div className="segments">
          {['', '换乘', '机会', '关键站'].map((k) => (
            <button
              aria-pressed={filter === k}
              className={filter === k ? 'on' : ''}
              key={k}
              onClick={() => setFilter(k)}
            >
              {k || '全部'}
            </button>
          ))}
        </div>
        {!!stops.length && (
          <select
            className="waypoint"
            aria-label="指定途经站"
            value={via}
            onChange={(e) => {
              setVia(e.target.value)
              setFilter('')
              setQuery('')
            }}
          >
            <option value="">指定途经站</option>
            {stops.map((n) => (
              <option key={n} value={n}>
                经 {n}
              </option>
            ))}
          </select>
        )}
        <label className="book-search">
          <Search size={16} />
          <input
            value={query}
            aria-label="筛选路线"
            onChange={(e) => setQuery(e.target.value)}
            placeholder="站名或线路"
          />
        </label>
      </div>
      <div className="scroll-inner departure-list" key={filter + query + via}>
        <div className="route-start">
          <MapPinned size={15} />
          {p.station} 出发 · {rows.length} 种走法 <b>可用 {s.points} 点</b>
        </div>
        {via && (
          <p className="rail-tip via-hint">
            经过 <b>{via}</b> 再停靠，不额外收取途经费。换乘照常计费，经过机会站不会停下领取。
            <button onClick={() => setVia('')}>清除</button>
          </p>
        )}
        {p.side === 'runner' && (
          <p className="rail-tip">预警表示追方按基础骰面可达。预警未计技能、道具、事件和预付。</p>
        )}
        {!!p.prepaid && (
          <p className="rail-tip">本站预付 {p.prepaid} 点。起步换线的走法已抵扣，直接离站会清空预付。</p>
        )}
        {canProbe(s) && <p className="rail-tip">确认移动前需免费探测一次。增强探测的能力请在扫描前发动。</p>}
        {rows.map(({ m, i, tags }) => (
          <button key={i} onClick={() => choose(m)}>
            <div className="journey-icon">
              {m.path.length ? <Footprints size={16} /> : <Timer size={16} />}
            </div>
            <span>
              <b>
                {m.path.length
                  ? m.to
                  : i
                    ? '仅换乘 ' + lineName(m.line!, s.map)
                    : m.deposit
                      ? '待命预付换乘'
                      : '原地待命'}
              </b>
              {tags.map((tag) => (
                <em className={tag.startsWith('预警') ? 'danger-notice' : ''} key={tag}>
                  {tag}
                </em>
              ))}
              <small>
                {m.legs.map((l, k) => (
                  <span key={k}>
                    {k > 0 && <span> 在 {l.from} 换 </span>}
                    <i
                      style={{ background: s.map.lines.find((r) => r.id === l.line)?.color }}
                      className="lineNo"
                    >
                      {l.line}
                    </i>{' '}
                    {l.steps > 0 && l.steps + '站'}
                  </span>
                ))}
                {m.transfer > 0
                  ? '　含换乘 ' + m.transfer + ' 点'
                  : m.legs.length > 1
                    ? '　免费换线'
                    : m.legs.length
                      ? ''
                      : m.deposit
                        ? '不移动，下次从本站换线时抵扣'
                        : '不移动'}
              </small>
              {(m.legs.length > 1 || via) && <small className="trail">{m.path.join(' › ')}</small>}
            </span>
            <strong>{m.cost} 点</strong>
            <ChevronRight size={15} />
          </button>
        ))}
        {!rows.length && (
          <p>
            {via
              ? '暂无可用的途经路线，试试清除途经站或更改筛选条件。'
              : '没有匹配的走法。换个筛选条件或使用道具增加行动点。'}
          </p>
        )}
      </div>
    </Dialog>
  )
}
export function Intel({
  s,
  p,
  close,
  choose,
}: {
  s: GameState
  p: Player
  close: () => void
  choose: (name: string) => void
}) {
  const contacts = evidence(s, p.side)
  const [target, setTarget] = useState(contacts[0]?.id)
  const selected = contacts.find((c) => c.id === target)
  const ordered =
    selected?.candidates
      .slice()
      .sort((a, b) => distance(s.map, p.station, a) - distance(s.map, p.station, b)) ?? []
  return (
    <Dialog title="共享探测" close={close}>
      <div className="scroll-inner intel">
        <div className="row contact-tags">
          {contacts.map((c) => {
            const hero = s.players.find((q) => q.id === c.id)!
            return (
              <button key={c.id} aria-pressed={target === c.id} onClick={() => setTarget(c.id)}>
                <Face id={hero.role} />
                <span>
                  {roles[hero.role].name}
                  <small>{c.exact ? '已锁定' : c.candidates.length + ' 个候选'}</small>
                </span>
              </button>
            )
          })}
        </div>
        {selected ? (
          <>
            <h3>
              <ScanLine size={16} />
              共享线索
            </h3>
            {selected.reports.map((c) => (
              <div className="clue-row" key={c.hunterId}>
                <b>{roles[s.players.find((q) => q.id === c.hunterId)!.role].name}</b>
                <small>{c.from}</small>
                <ArrowRight size={14} />
                {c.station ?? c.direction + ' · ' + (c.band ?? '距离未知')}
              </div>
            ))}
            <h3>{selected.exact ? '已知位置' : '符合全部线索的车站'}</h3>
            <p>按离你最近的站数排序，未计换乘。选择车站可规划路线。目标完成下次行动后，本组线索失效。</p>
            {ordered.map((n) => (
              <button className="intel-station" key={n} onClick={() => choose(n)}>
                {n}
                <Lines state={s} name={n} />
                <small>{distance(s.map, p.station, n)} 站</small>
                <ChevronRight size={14} />
              </button>
            ))}
          </>
        ) : (
          <p>还没有共享线索。追踪者掷骰后可以免费探测一次，按各自所在站返回探测结果。</p>
        )}
      </div>
    </Dialog>
  )
}
