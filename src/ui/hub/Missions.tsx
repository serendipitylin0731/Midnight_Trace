import { useLayoutEffect, useRef, useState } from 'react'
import {
  CalendarDays,
  Check,
  CircleCheckBig,
  Flag,
  Map,
  TicketCheck,
  ArrowRight,
  Clock3,
  TrainFront,
  Route,
  Layers,
  Zap,
  Waypoints,
  MapPin,
  Ticket,
  Users,
  Trophy,
  Radio,
  Sparkles,
  Shirt,
  ArrowLeftRight,
  Star,
  Book,
  type LucideIcon,
} from 'lucide-react'
import { Commissions } from '../Commissions'
import { contracts } from '../contracts'
import { asset } from '../assets'
import { pad } from '../shared'
import { sound } from '../sfx'
import { byId, kinds } from './collection'
import { Loot } from './Resources'
import { SupplyArt } from './SupplyArt'
import { todayChips, dailyChips } from './heroes'
import { quests, ready, taskSupplies, unclaimed, type Quest, type Group } from './progress'
import { Preview, HubTitle, type HubState } from './Kit'
import { currencies } from './store'

const sections = [
  ['day', '每日任务', CalendarDays],
  ['week', '每周任务', Flag],
  ['road', '生涯成就', Trophy],
  ['jobs', '城市委托', Map],
] as const

const taskIcons: Record<string, LucideIcon> = {
  game: TrainFront,
  stops: Route,
  cards: Layers,
  skills: Zap,
  changes: ArrowLeftRight,
  finds: MapPin,
  bonus: TicketCheck,
  days: CalendarDays,
  maps: Map,
  switch: ArrowLeftRight,
  roles: Users,
  win: Trophy,
  draw: Ticket,
  wear: Shirt,
  promote: Star,
  academy: Book,
  trip: Route,
  master: Trophy,
  start: TrainFront,
  escape: Waypoints,
  caught: Flag,
  lock: Radio,
  job: Ticket,
  journey: MapPin,
  court: Users,
  career: Star,
  album: Sparkles,
  cities: Map,
  all: Users,
  jobs: TicketCheck,
}
export function Missions({
  profile: p,
  show,
  note,
  apply,
  soundOn,
  go,
  start,
}: HubState & { start?: string }) {
  const [group, switchTo] = useState<Group | 'jobs'>(start?.startsWith('road-') ? 'road' : 'day')
  const target = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    target.current?.scrollIntoView({ block: 'center' })
  }, [start, group])
  const list = group === 'jobs' ? [] : quests(p, group)
  const completed = group === 'jobs' ? p.record.tickets.length : list.filter((q) => q.value >= q.goal).length
  const total = group === 'jobs' ? contracts.length : list.length
  const available = unclaimed(p)
  const chips = todayChips(p.day.stats.openGames)
  const row = (q: Quest) => {
    const done = q.value >= q.goal
    const item = q.cosmetic ? byId[q.cosmetic] : undefined
    const Glyph = q.claimed ? Check : (taskIcons[q.id.slice(q.id.indexOf('-') + 1)] ?? Flag)
    function handle() {
      if (ready(q)) collect(q.id)
      else if (q.action === 'play') show('setup')
      else if (q.action === 'hunter' || q.action === 'runner') show('setup:' + q.action)
      else if (q.action === 'jobs') switchTo('jobs')
      else go(q.action)
    }
    return (
      <article
        key={q.id}
        data-quest={q.id}
        ref={q.id === start ? target : undefined}
        data-target={q.id === start || undefined}
        className={'quest' + (q.claimed ? ' claimed' : done ? ' complete' : '')}
      >
        <div className="quest-badge" aria-hidden="true">
          {item ? <Preview art={item} /> : <Glyph />}
        </div>
        <div className="quest-info">
          <b>{q.name}</b>
          <span>{q.text}</span>
          <div>
            <span>
              <i style={{ width: Math.min(1, q.value / q.goal) * 100 + '%' }} />
            </span>
            <strong>
              {Math.min(q.value, q.goal)} / {q.goal}
            </strong>
          </div>
        </div>
        <div className="quest-loot">
          <em>+{q.xp} XP</em>
          {item && (
            <strong
              className="quest-prize"
              style={{ color: 'color-mix(in srgb, ' + item.accent + ' 56%, white)' }}
            >
              {kinds[item.kind]} · {item.name}
              {p.items.owned.includes(item.id) && !q.claimed ? '（已拥有）' : ''}
            </strong>
          )}
          <Loot value={taskSupplies(q)} />
        </div>
        <button
          disabled={q.claimed}
          className={ready(q) ? 'signal-btn' : 'metal-btn'}
          onClick={handle}
          aria-label={q.name + (q.claimed ? ' 已领取' : done ? ' 领取' : ' 前往')}
        >
          {q.claimed ? (
            <>
              <Check size={16} />
              已领取
            </>
          ) : done ? (
            '领取'
          ) : (
            <>
              前往
              <ArrowRight size={15} />
            </>
          )}
        </button>
      </article>
    )
  }
  function collect(id?: string) {
    const { award } =
      id && group !== 'jobs'
        ? apply({ type: 'claim', group, id, period: group === 'road' ? undefined : p[group].key })
        : apply({ type: 'claim' })
    if (award) sound('card', soundOn)
    else note('已更新任务进度')
  }
  const tip = {
    day: '每日 0 点刷新',
    week: '周一 0 点刷新',
    road: '永久成就 · 外观仅首次获得',
    jobs: '每城双线委托',
  }[group]
  return (
    <section className="hub-screen quest-page">
      <HubTitle title="任务中心" caption="MISSIONS" go={go}>
        <button className="signal-btn take-all" onClick={() => collect()} disabled={!available.length}>
          <CircleCheckBig size={18} />
          一键领取{available.length ? ' · ' + available.length : ''}
        </button>
      </HubTitle>
      <div className="work-grid">
        <div className="task-rail">
          <div className="task-art">
            <img src={asset('terminal.webp')} alt="" />
            <span>
              <small>完成进度</small>
              <strong>
                {pad(completed)} <em>/ {pad(total)}</em>
              </strong>
            </span>
            <div>
              <i style={{ width: (completed / total) * 100 + '%' }} />
            </div>
          </div>
          <div className="task-sections">
            {sections.map(([id, label, Icon]) => (
              <button onClick={() => switchTo(id)} aria-pressed={group === id} key={id}>
                <Icon size={19} />
                {label}
                {id !== 'jobs' && quests(p, id).some(ready) && <i className="reward-dot" />}
              </button>
            ))}
          </div>
          <small className="task-fineprint">
            每日全勤可领 1 张{currencies.tickets}。周期结束后，已完成的任务奖励自动发放。
          </small>
        </div>
        <div className="task-right">
          <div className="page-caption">
            <h2>
              {sections.find((x) => x[0] === group)![1]}{' '}
              <span>
                {completed} / {total}
              </span>
            </h2>
            <small>
              <Clock3 size={14} />
              {tip}
            </small>
          </div>
          <div className="task-scroll" key={group}>
            {group === 'jobs' ? (
              <>
                <div className="bonus-note">
                  <TicketCheck size={18} />
                  自由对局中每张新纪念票额外奖励生涯经验 50 点。
                </div>
                <Commissions collected={p.record.tickets} play={(id) => show('contract:' + id)} />
              </>
            ) : (
              <>
                {group === 'day' && (
                  <div className="chip-bonus">
                    <SupplyArt kind="chips" />
                    <b>
                      进阶芯片　{chips.collected} / {dailyChips}
                    </b>
                    <span>{chips.next ? '下一局结算 +' + chips.next : '今日已领完'}</span>
                    <small>自由对局 · 首局 2 枚，次局 1 枚</small>
                  </div>
                )}
                {list
                  .slice()
                  .sort(
                    (a, b) => Number(ready(b)) - Number(ready(a)) || Number(a.claimed) - Number(b.claimed),
                  )
                  .map(row)}
                <p className="task-mobile-tip">真人对局结算后计入。周期刷新时自动补发已完成的奖励。</p>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
