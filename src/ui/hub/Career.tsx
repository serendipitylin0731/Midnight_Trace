import { useState } from 'react'
import {
  Activity,
  Award,
  Gauge,
  TrainFront,
  GalleryVerticalEnd,
  PencilLine,
  BookOpen,
  ChevronRight,
  Medal,
  MapPinned,
  Route,
  TicketCheck,
  UsersRound,
} from 'lucide-react'
import { CostumeArt, FactionMark, useLook } from '../Look'
import { cityBoard } from '../../maps/catalog'
import { organizations, roles } from '../../game/roles'
import { SkyCover } from './CityMotion'
import { Dialog, Face, teamName } from '../shared'
import { displayDuration } from '../matchTime'
import { badges } from '../passport'
import { contracts } from '../contracts'
import { levelOf, validName, type Entry, type Totals } from './progress'
import type { Session } from '../session'
import { Titles, Report, grades } from './CareerDetails'
import './details.css'
import './careerAnalysis.css'
import { useDaylight } from './Daylight'
import { HubTitle, Identity, When, type HubState } from './Kit'
import { currencies } from './store'

const sections = ['最近战绩', '特员记录', '行动统计']
const periods = ['累计', '本周', '今日']

function ActivityCharts({ stats: t }: { stats: Totals }) {
  // The accounting layer records a mixed game on both sides. Split it out
  // once here so the three sectors cover exactly one circle.
  const runner = Math.max(0, t.runner - t.mixed)
  const hunter = Math.max(0, t.hunter - t.mixed)
  const attributed = runner + hunter + t.mixed === t.games
  const sides = [
    [teamName.runner, runner, 'runner'],
    [teamName.hunter, hunter, 'hunter'],
    ['双方同屏', t.mixed, 'mixed'],
  ] as const
  const actions = [
    ['换乘', t.changes],
    ['技能', t.skills],
    ['道具', t.cards],
    ['扫描', t.probes],
  ] as const
  const peak = Math.max(1, ...actions.map(([, count]) => count))
  const pct = (value: number) => (100 * value) / t.games + '%'
  return (
    <div className="career-charts">
      <section className="career-split">
        <h3>出战阵营</h3>
        <div className="split-figure">
          <div className="split-gauge">
            <i
              aria-hidden
              style={
                attributed
                  ? {
                      background: `conic-gradient(var(--flight) ${pct(runner)}, var(--pursuit) 0 ${pct(runner + hunter)}, var(--shared) 0)`,
                    }
                  : undefined
              }
            />
            <strong>{t.games}</strong>
            <span>局</span>
          </div>
          {attributed ? (
            <dl>
              {sides.map(([name, count, side]) => (
                <div key={side} className={'split-' + side}>
                  <dt>{name}</dt>
                  <dd>{count}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <small>部分对局没有阵营记录</small>
          )}
        </div>
      </section>
      <section className="career-bars">
        <h3>行动次数</h3>
        <dl>
          {actions.map(([label, count]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <span aria-hidden>
                  <i style={{ width: (count / peak) * 100 + '%' }} />
                </span>
                <b style={{ minWidth: String(peak).length + 'ch' }}>{count}</b>
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="career-outcomes">
        <h3>个人战果</h3>
        <dl>
          <div className="split-runner">
            <dt>
              <FactionMark side="runner" />
              撤离
            </dt>
            <dd>
              {t.escapes}
              <small>人次</small>
            </dd>
          </div>
          <div className="split-hunter">
            <dt>
              <FactionMark side="hunter" />
              抓获
            </dt>
            <dd>
              {t.catches}
              <small>人</small>
            </dd>
          </div>
        </dl>
      </section>
    </div>
  )
}

function matchRow(m: Entry, inspect: (m: Entry) => void) {
  return (
    <button onClick={() => inspect(m)} className={'log-strip track-' + m.result} key={m.id}>
      <strong>{grades[m.result]}</strong>
      <span>
        <b>
          {m.challenge && '主线 ' + m.challenge.id + ' · '}
          {cityBoard(m.board).title}　{m.grade}
        </b>
        <small>
          <When at={m.at} /> · 第 {m.round} 轮{m.time ? ' · ' + displayDuration(m.time) : ''}
        </small>
      </span>
      <span className="log-side">
        {m.side === 'mixed' ? '双方真人' : teamName[m.side]}
        <small>
          撤离 {m.escaped} / {m.runners}
        </small>
      </span>
      <div className="log-actors">
        {m.actors.slice(0, 3).map((r) => (
          <Face key={r} id={r} />
        ))}
        {m.actors.length > 3 && <em>+{m.actors.length - 3}</em>}
      </div>
      <span className="log-gain">
        {m.xp ? m.xp + ' XP' : m.challenge ? '主线' : '—'}
        <small>
          {currencies.coins} +{m.coins}
        </small>
      </span>
      <ChevronRight size={15} />
    </button>
  )
}

export function Career({
  profile: p,
  go,
  show,
  apply,
  note,
  replays,
  board,
}: HubState & { replays: Session[]; board: string }) {
  const { minute: lighting } = useDaylight()
  const look = useLook(p.items.showcase, p.items.lobbyLook)
  const [titles, browse] = useState(false)
  const [detail, inspect] = useState<Entry>()
  function equip(title: string) {
    apply({ type: 'title', title })
    browse(false)
    note(title ? '已佩戴　' + title : '已跟随等级更新称号')
  }
  const [renaming, rename] = useState(false)
  const [value, input] = useState(p.name)
  const [tab, select] = useState(0)
  const [period, selectPeriod] = useState(0)
  const lv = levelOf(p.xp),
    stats = p.stats,
    book = p.record
  const listed = stats.games - stats.mixed
  const rank = Object.entries(p.usage).sort(
    ([, a], [, b]) => b.games - a.games || b.wins - a.wins || b.stops - a.stops,
  )
  const name = value.trim()
  const valid = validName(name)
  const viewed = [stats, p.week.stats, p.day.stats][period]
  return (
    <section className="hub-screen career-page">
      <HubTitle title="个人生涯" caption="CAREER" go={go}>
        <button className="collection-key" data-page="closet" onClick={() => go('closet')}>
          <GalleryVerticalEnd />
          <b>我的收藏</b>
          <ChevronRight />
        </button>
      </HubTitle>
      <div className="career-flow">
        <div className="career-main">
          <section className="pass-card">
            <SkyCover className="pass-wall" board={board} theme={p.items.equipped.scene} minute={lighting} />
            <CostumeArt className="pass-hero" look={look} />
            <div>
              <div className="profile-line">
                <button
                  aria-label="更换头像"
                  className="profile-identity"
                  onClick={() => go('closet', p.items.equipped.avatar)}
                >
                  <Identity profile={p} />
                </button>
                <button
                  className="edit-name"
                  onClick={() => {
                    input(p.name)
                    rename(true)
                  }}
                  aria-label="修改昵称"
                >
                  <PencilLine size={16} />
                </button>
              </div>
              <b>
                {lv.current} / {lv.need} XP
              </b>
              <small>累计经验　{p.xp}</small>
              <div className="profile-links">
                <button className="profile-edit" onClick={() => go('hall', 'standby')}>
                  更换展示 <ChevronRight size={14} />
                </button>
                <button className="profile-edit" onClick={() => browse(true)}>
                  生涯称号 <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </section>
          <section className="career-totals">
            <div>
              <b>{book.played}</b>
              <small>
                <TrainFront />
                完成对局
              </small>
            </div>
            <div>
              <b>{listed ? ((stats.wins * 100) / listed).toFixed(1) + '%' : '—'}</b>
              <small>
                <Gauge />
                单阵营胜率
              </small>
            </div>
            <div>
              <b>
                {stats.wins}
                <i>/</i>
                {stats.draws}
                <i>/</i>
                {listed - stats.wins - stats.draws}
              </b>
              <small>
                <Award />胜 / 平 / 负
              </small>
            </div>
            <div>
              <b>{book.miles}</b>
              <small>
                <Activity />
                累计站数
              </small>
            </div>
            <button className="book-link" onClick={() => show('passport')}>
              <BookOpen size={16} />
              城市护照
              <span>
                <MapPinned size={15} />
                {book.boards.length} 城
              </span>
              <span>
                <Medal size={15} />
                {book.badges.length} / {badges.length}
              </span>
              <span>
                <TicketCheck size={15} />
                {book.tickets.length} / {contracts.length}
              </span>
              <ChevronRight size={16} />
            </button>
          </section>
        </div>
        <div className="career-data">
          <div className="career-tabs">
            <div className="switch-track">
              {sections.map((x, i) => (
                <button key={x} aria-pressed={tab === i} onClick={() => select(i)}>
                  {x}
                </button>
              ))}
            </div>
            {tab === 2 && (
              <div className="career-period" role="group" aria-label="统计时段">
                {periods.map((label, i) => (
                  <button key={label} aria-pressed={period === i} onClick={() => selectPeriod(i)}>
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
          {tab !== 2 && (
            <p className="career-note">
              {tab === 0
                ? '保留最近 24 局。双方都由真人操控的对局单独记录，不计入胜率。'
                : '按真人出场次数排名，特员胜负按所在阵营计算。'}
              {book.played > stats.games ? ' 旧护照保留场次和里程，详细数据自本版起统计。' : ''}
            </p>
          )}
          {tab === 2 ? (
            <section className="career-analysis" aria-live="polite" aria-label={periods[period] + '行动统计'}>
              {viewed.games ? (
                <>
                  <ActivityCharts stats={viewed} />
                  <p className="career-note">仅统计真人行动。双方同屏的对局单列，战果合并计算。</p>
                </>
              ) : (
                <div className="empty-log">
                  <Activity size={36} />
                  <b>{period ? periods[period] : ''}暂无行动记录</b>
                  <small>完成对局后可查看出战阵营、行动次数与个人战果。</small>
                  <button className="metal-btn" onClick={() => show('setup')}>
                    前往对局 <ChevronRight size={16} />
                  </button>
                </div>
              )}
            </section>
          ) : !stats.games ? (
            <div className="empty-log">
              <svg className="empty-route" viewBox="0 0 480 100" aria-hidden="true">
                <path
                  d="M0 68H90L127 31H176L210 65H270L304 31H353L390 68H480"
                  stroke="currentColor"
                  strokeWidth="2"
                  fill="none"
                />
                <path
                  d="M0 86H96L132 50H163L196 83H284L317 50H348L384 86H480"
                  stroke="currentColor"
                  fill="none"
                  strokeDasharray="3 7"
                />
                {[90, 151, 329, 390].map((x) => (
                  <circle
                    key={x}
                    cx={x}
                    cy={x < 100 || x > 380 ? 68 : 31}
                    r="6"
                    stroke="currentColor"
                    strokeWidth="3"
                    fill="#09192a"
                  />
                ))}
              </svg>
              {tab === 0 ? <Route size={37} /> : <UsersRound size={37} />}
              <b>{tab === 0 ? '第一段旅程，从这里开始' : '还没有特员出场记录'}</b>
              <small>完成一场有真人参与的对局，解锁详细统计。</small>
              <button className="metal-btn" onClick={() => show('setup')}>
                前往对局 <ChevronRight size={16} />
              </button>
            </div>
          ) : tab === 0 ? (
            p.matches.map((m) => matchRow(m, inspect))
          ) : (
            <div className="usage-grid">
              {rank.map(([id, e]) => (
                <button key={id} onClick={() => go('heroes', id)}>
                  <Face id={id} />
                  <span>
                    <b>{roles[id].name}</b>
                    <small>{organizations[roles[id].org].name}</small>
                  </span>
                  <span>
                    <b>
                      {e.games} 局 · {e.wins} 胜
                    </b>
                    <small>行进 {e.stops} 站</small>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {detail && (
        <Report
          entry={detail}
          footage={replays.find((g) => g.runId === detail.id)}
          close={() => inspect(undefined)}
        />
      )}
      {titles && <Titles profile={p} close={() => browse(false)} equip={equip} />}
      {renaming && (
        <Dialog title="修改昵称" close={() => rename(false)}>
          <form
            className="rename-form"
            onSubmit={(e) => {
              e.preventDefault()
              if (valid) {
                apply({ type: 'name', name })
                rename(false)
                note('已更新乘客昵称')
              }
            }}
          >
            <input
              autoFocus
              aria-label="乘客昵称"
              value={value}
              onChange={(e) => input(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              maxLength={24}
            />
            <p>本机共用，支持 1 至 12 个字符。</p>
            <button className="signal-btn" disabled={!valid} type="submit">
              保存昵称
            </button>
          </form>
        </Dialog>
      )}
    </section>
  )
}
