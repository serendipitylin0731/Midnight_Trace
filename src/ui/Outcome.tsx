import { cityScene } from './hub/cities'
import { asset } from './assets'
import { FactionMark } from './Look'
import { displayDuration, localAverage } from './matchTime'
import type { Entry } from './hub/progress'
import { House } from 'lucide-react'
import type { Recent } from './recent'
import { Review } from './Review'
import { TicketAlbum, EarnedTickets } from './Commissions'
import { contracts } from './contracts'
import { Clapperboard } from 'lucide-react'
import { useState } from 'react'
import {
  Award,
  ChevronsRight,
  BookOpen,
  Compass,
  Fingerprint,
  Flag,
  Footprints,
  MapPin,
  Medal,
  RefreshCw,
  RotateCcw,
  Route,
  ScanLine,
  Star,
  TicketCheck,
  Trophy,
  UsersRound,
} from 'lucide-react'
import { roles } from '../game/roles'
import { score } from '../game/score'
import { modes } from '../maps/catalog'
import { fullMaps } from '../maps/full'
import { badges, type Passport } from './passport'
import { Dialog, Face, pad, teamName, teamColor } from './shared'
import type { Session } from './session'
import { stageCost, stageById } from './hub/campaign'
import { useStamina, Stamina } from './hub/Stamina'
import { StoryResult } from './hub/Story'
import { Loot } from './hub/Resources'
import './outcome.css'

export function ResultPass({ s, seed }: { s: Session['s']; seed?: number }) {
  const r = score(s)
  const winner = s.winner!
  return (
    <div className={'final-pass ' + winner}>
      <div
        aria-hidden
        className="pass-print"
        style={{ backgroundImage: 'url("' + asset(cityScene(s.map.id).file) + '")' }}
      />
      {winner !== 'draw' && (
        <div className="pass-seal" aria-hidden>
          <FactionMark side={winner} />
        </div>
      )}
      <div className="arrival-count" style={{ '--percent': r.percent + '%' } as React.CSSProperties}>
        <div>
          <strong>
            {r.escaped}
            <small> / {r.total}</small>
          </strong>
          成功撤离
        </div>
      </div>
      <div className="outcome-info">
        <small>
          {s.map.title}　·　{modes[s.map.mode ?? 'full'].name}　/　R{pad(s.round)}
        </small>
        <h1>{s.reason.endsWith('投降') ? s.reason : r.grade}</h1>
        <b>
          {winner === 'draw' ? <Flag size={16} /> : <Trophy size={16} />}
          {winner === 'draw' ? '平局' : teamName[winner] + '获胜'}
        </b>
        <p>
          {r.escaped} 人撤离　{r.caught} 人被捕　{r.active} 人滞留
        </p>
      </div>
      <div className="stub">
        <i />
        {seed === undefined ? 'CH　00' : 'MC　' + seed}
      </div>
    </div>
  )
}

export function Result({
  staminaFullAt,
  reward,
  ready,
  home,
  tasks,
  backToStory,
  recent,
  session,
  passport,
  close,
  again,
  setup,
  openBook,
}: {
  staminaFullAt: number
  reward?: Entry
  ready: number
  home: () => void
  tasks: () => void
  backToStory: () => void
  recent: Recent[]
  session: Session
  passport: Passport
  close: () => void
  again: (repeat: boolean) => void
  setup: () => void
  openBook: () => void
}) {
  const { s, humans, seed } = session
  const stage = stageById(session.stage)
  const current = useStamina(staminaFullAt)
  const cost = stage ? stageCost(stage) : 0
  const short = current < cost
  const Gains = ready ? 'button' : 'div'
  const average = localAverage(session, recent)
  const earned = session.surrendered ? [] : (reward?.badges ?? passport.latest)
  const tickets = session.surrendered ? [] : (reward?.tickets ?? passport.newTickets)
  const [details, change] = useState(false)
  const [replay, view] = useState(false)
  if (replay && s.winner && session.history?.steps.length)
    return <Review s={s} history={session.history} back={() => view(false)} />
  return (
    <Dialog title="对局结算" wide close={close}>
      <div className="scroll-inner outcome">
        <ResultPass s={s} seed={seed} />
        <div className="outcome-brief">
          <span>
            开局种子 <b>{seed}</b>
          </span>
          {!!session.history?.steps.length && (
            <button className="link-btn review-btn" onClick={() => view(true)}>
              <Clapperboard size={15} />
              路线复盘
            </button>
          )}
          <button className="link-btn" onClick={openBook}>
            <BookOpen size={15} />
            城市护照 <ChevronsRight size={14} />
          </button>
        </div>
        {session.surrendered && <p className="note">本局已投降，无结算奖励。</p>}
        {session.stage && !session.surrendered && (
          <StoryResult session={session} back={backToStory} report={reward?.challenge} />
        )}
        {reward && (
          <Gains className="match-gains" onClick={ready ? tasks : undefined}>
            <TicketCheck size={21} />
            <span>
              {reward.xp > 0 && <b>生涯经验 +{reward.xp}</b>}
              {reward.payouts && <Loot value={reward.payouts} labels />}
            </span>
            {ready > 0 && (
              <small>
                前往任务中心 · 待领 {ready} <ChevronsRight size={14} />
              </small>
            )}
          </Gains>
        )}
        {!!session.elapsedMs && (
          <p className="match-time">
            <span>
              本局用时 <b>{displayDuration(session.elapsedMs)}</b>
            </span>
            {average && (
              <span>
                相同设置近 {average.n} 局平均 <b>{displayDuration(average.ms)}</b>
              </span>
            )}
          </p>
        )}
        {humans.length > 0 && <EarnedTickets tickets={tickets} />}
        {humans.length > 0 && earned.length > 0 && (
          <div className="unlocks">
            {earned.map((name) => (
              <span key={name}>
                <Medal size={14} />
                {name}
              </span>
            ))}
          </div>
        )}
        <div className="outcome-sort row">
          <h3>全员战报</h3>
          <div className="segments">
            <button className={!details ? 'on' : ''} onClick={() => change(false)}>
              行动结果
            </button>
            <button className={details ? 'on' : ''} onClick={() => change(true)}>
              详细数据
            </button>
          </div>
        </div>
        {details && (
          <small className="report-note">
            “有信号”统计扫描结果大于零的次数。一次收到多个信号只计一次，假信号也计入。
          </small>
        )}
        <div className={'report-grid' + (details ? ' details' : '')}>
          <div className="stat-head">
            <span>特员</span>
            {details ? (
              ['站数', '换线', '机会', '出牌', '技能', '扫描', '有信号'].map((t) => <span key={t}>{t}</span>)
            ) : (
              <>
                <span>终点</span>
                <span>状态</span>
              </>
            )}
          </div>
          {s.players.map((p) => (
            <div key={p.id} className={p.side}>
              <div>
                <Face id={p.role} />
                <b>{roles[p.role].name}</b>
                {humans.includes(p.id) && <Star size={11} fill="currentColor" />}
              </div>
              {details ? (
                [
                  p.stats.stops,
                  p.stats.changes,
                  p.stats.finds,
                  p.stats.cards,
                  p.stats.skills,
                  p.stats.probes,
                  p.stats.locks,
                ].map((n, i) => <span key={i}>{n || '–'}</span>)
              ) : (
                <>
                  <span className="last-stop">
                    {p.retiredAt > 0 && <small>R{pad(p.retiredAt)}</small>}
                    {p.station}
                  </span>
                  <span className={p.escaped ? 'exit-ok' : p.captured ? 'caught' : ''}>
                    {p.side === 'hunter'
                      ? '抓获 ' + p.stats.catches + ' 人'
                      : p.escaped
                        ? '已撤离'
                        : p.captured
                          ? '被捕'
                          : '滞留'}
                  </span>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
      {stage && (
        <div className="report-stamina">
          <Stamina current={current} fullAt={staminaFullAt} />
          <span>{short ? '体力不足' : '再次挑战'} · 需 {cost} 点</span>
        </div>
      )}
      <div className="dialog-foot report-foot">
        <button className="link-btn" onClick={session.stage ? backToStory : setup}>
          <UsersRound size={16} />
          {session.stage ? '返回主线' : '调整阵容'}
        </button>
        <button className="secondary" disabled={short} onClick={() => again(true)}>
          <RotateCcw size={16} />
          同种重开
        </button>
        <button className="secondary report-home" onClick={home}>
          <House size={16} />
          返回大厅
        </button>
        <button className="primary" disabled={short} onClick={() => again(false)}>
          <RefreshCw size={16} />
          {session.stage ? '重新挑战' : '再来一局'}
        </button>
      </div>
    </Dialog>
  )
}

const icons = [
  TicketCheck,
  UsersRound,
  ScanLine,
  Flag,
  Route,
  ScanLine,
  MapPin,
  Star,
  ChevronsRight,
  Fingerprint,
  Footprints,
  Medal,
  Compass,
  BookOpen,
  Award,
  Trophy,
]
export function PassportBook({
  record,
  close,
  play,
}: {
  record: Passport
  close: () => void
  play: (id: string) => void
}) {
  const [tab, setTab] = useState(0)
  return (
    <Dialog title="城市护照" close={close} wide>
      <div className="scroll-inner travel-book">
        <section className="pass-overview">
          <div>
            <strong>{record.played}</strong>场对局
          </div>
          <div>
            <strong>{record.miles}</strong>站旅程
          </div>
          <div>
            <strong>
              {record.roles.length}
              <span> / 50</span>
            </strong>
            位特员
          </div>
          <div>
            <strong>
              {record.boards.length}
              <span> / {fullMaps.length}</span>
            </strong>
            座城市
          </div>
        </section>
        <div className="book-switch segments">
          <button className={!tab ? 'on' : ''} aria-pressed={!tab} onClick={() => setTab(0)}>
            城市印章
          </button>
          <button className={tab === 1 ? 'on' : ''} aria-pressed={tab === 1} onClick={() => setTab(1)}>
            荣誉 {record.badges.length} / {badges.length}
          </button>
          <button className={tab === 2 ? 'on' : ''} aria-pressed={tab === 2} onClick={() => setTab(2)}>
            纪念票 {record.tickets.length} / {contracts.length}
          </button>
        </div>
        {tab === 0 ? (
          <>
            <p>完成一场有本地玩家的对局即可盖章。同一座城市以双方身份各胜一局，获得双圈金印。</p>
            <div className="city-stamps">
              {fullMaps.map((m) => {
                const collected = record.boards.includes(m.id)
                const wins = (side: string) => record.wins.includes(m.id + ':' + side)
                return (
                  <article
                    key={m.id}
                    className={
                      wins('hunter') && wins('runner') ? 'visited master' : collected ? 'visited' : ''
                    }
                  >
                    <small>{m.title}</small>
                    <b>{m.title}</b>
                    <div>
                      <i title={modes[m.mode!].name} className={collected ? 'visited' : ''} />
                    </div>
                    <span>
                      {(['runner', 'hunter'] as const).map((side) => (
                        <small key={side} style={{ color: wins(side) ? teamColor[side] : undefined }}>
                          {side === 'runner' ? '夜渡' : '巡轨'}
                        </small>
                      ))}
                    </span>
                  </article>
                )
              })}
            </div>
            <small>阵营名亮起表示该阵营曾获胜。</small>
          </>
        ) : tab === 2 ? (
          <TicketAlbum collected={record.tickets} play={play} />
        ) : (
          <div className="honors">
            {badges.map((b, i) => {
              const Icon = icons[i]
              const unlocked = record.badges.includes(b.name)
              return (
                <div key={b.name} className={unlocked ? 'earned' : ''}>
                  <Icon size={23} />
                  <div>
                    <b>{b.name}</b>
                    <small>{b.description}</small>
                  </div>
                </div>
              )
            })}
          </div>
        )}
        <p>仅在当前浏览器累计本地玩家的进度。同屏玩家共用护照，全 AI 观战不计入。收藏不改变能力。</p>
      </div>
    </Dialog>
  )
}
