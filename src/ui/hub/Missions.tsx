import { useState } from 'react'
import { CalendarDays, Check, CircleCheckBig, Flag, Map, TicketCheck, ArrowRight, Clock3 } from 'lucide-react'
import { Commissions } from '../Commissions'
import { contracts } from '../contracts'
import { asset } from '../assets'
import { pad } from '../shared'
import { sound } from '../sfx'
import { Loot } from './Resources'
import { todayChips, dailyChips } from './heroes'
import { quests, ready, taskSupplies, unclaimed, type Quest, type Group } from './progress'
import { Coin, HubTitle, type HubState } from './Kit'

const sections = [
  ['day', '每日任务', CalendarDays],
  ['week', '每周任务', Flag],
  ['road', '成长之路', TicketCheck],
  ['jobs', '城市委托', Map],
] as const

export function Missions({ profile: p, show, note, apply, soundOn, go }: HubState) {
  const [group, switchTo] = useState<Group | 'jobs'>('day')
  const list = group === 'jobs' ? [] : quests(p, group)
  const completed = group === 'jobs' ? p.record.tickets.length : list.filter((q) => q.value >= q.goal).length
  const total = group === 'jobs' ? contracts.length : list.length
  const available = unclaimed(p)
  const chips = todayChips(p.day.stats.games)
  const row = (q: Quest) => {
    const done = q.value >= q.goal
    function handle() {
      if (ready(q)) collect(q.id)
      else if (q.action === 'play') show('setup')
      else if (q.action === 'hunter' || q.action === 'runner') show('setup:' + q.action)
      else if (q.action === 'jobs') switchTo('jobs')
      else go(q.action)
    }
    return (
      <article key={q.id} className={'quest' + (q.claimed ? ' claimed' : done ? ' complete' : '')}>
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
          <span>
            <Coin />× {q.passes}
          </span>
          <em>+{q.xp} XP</em>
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
    const { before, next } =
      id && group !== 'jobs'
        ? apply({ type: 'claim', group, id, period: group === 'road' ? undefined : p[group].key })
        : apply({ type: 'claim' })
    const tickets = next.items.passes - before.items.passes
    if (tickets > 0) {
      const h = next.heroes,
        prev = before.heroes
      const chips = h.chips - prev.chips
      note(
        '双券各 +' +
          tickets +
          '　手册 +' +
          (h.manuals - prev.manuals) +
          (chips ? '　芯片 +' + chips : '') +
          '　经验 +' +
          (next.xp - before.xp),
      )
      sound('card', soundOn)
    } else note('已更新任务进度')
  }
  const tip = { day: '每日 0 点刷新', week: '周一 0 点刷新', road: '永久任务', jobs: '每城双线委托' }[group]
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
            绿券招募特员，金券寻访皮肤和背景。周期结束后，已完成的奖励自动发放。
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
                  <Coin />
                  每张新委托纪念票额外奖励 2 张寻访券和 50 经验。
                </div>
                <Commissions collected={p.record.tickets} play={(id) => show('contract:' + id)} />
              </>
            ) : (
              <>
                {group === 'day' && (
                  <div className="chip-bonus">
                    <b>
                      进阶芯片　{chips.collected} / {dailyChips}
                    </b>
                    <span>{chips.next ? '下一局结算 +' + chips.next : '今日已领完'}</span>
                    <small>首局 2 枚 · 次局 1 枚</small>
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
