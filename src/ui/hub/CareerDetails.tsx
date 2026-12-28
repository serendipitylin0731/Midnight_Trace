import { useState } from 'react'
import {
  Check,
  Clapperboard,
  LockKeyhole,
  Medal,
  Route,
  ShieldCheck,
  Sparkles,
  TicketCheck,
} from 'lucide-react'
import { cityBoard, modes } from '../../maps/catalog'
import { roles } from '../../game/roles'
import { badges } from '../passport'
import { contracts } from '../contracts'
import { displayDuration } from '../matchTime'
import { Review } from '../Review'
import type { Session } from '../session'
import { Dialog, Face, teamName } from '../shared'
import { levelOf, levelTitles, titleUnlocked, type Profile, type Entry } from './progress'
import { stars, stageById } from './campaign'
import { Loot } from './Resources'
import { When } from './Kit'

export const grades = { win: '胜利', loss: '落败', draw: '平局', mixed: '同屏' }
export function Titles({
  profile: p,
  close,
  equip,
}: {
  profile: Profile
  close: () => void
  equip: (name: string) => void
}) {
  const lv = levelOf(p.xp)
  function choice(name: string, desc: string, rank = false) {
    const active = p.title === name
    const open = titleUnlocked(p, name)
    const Icon = rank ? Route : Medal
    return (
      <button
        className="title-choice"
        key={name}
        aria-pressed={active}
        disabled={!open}
        onClick={() => equip(name)}
      >
        <Icon size={20} />
        <span>
          <b>{name || '跟随等级'}</b>
          <small>{desc}</small>
        </span>
        {active ? <Check size={16} /> : !open ? <LockKeyhole size={15} /> : null}
      </button>
    )
  }
  return (
    <Dialog title="生涯称号" close={close} wide>
      <div className="scroll-inner titles">
        <p>每 200 经验提升一级。装备的称号会显示在大厅和生涯名片上。</p>
        {choice('', '当前为「' + lv.title + '」，随等级自动更新。', true)}
        <h3>
          等级称号{' '}
          <small>
            已解锁 {levelTitles.filter((t) => titleUnlocked(p, t)).length} / {levelTitles.length}
          </small>
        </h3>
        <div className="title-list">
          {levelTitles.map((t, i) => choice(t, '达到 Lv.' + (i * 5 + 1), true))}
        </div>
        <h3>
          护照荣誉{' '}
          <small>
            已解锁 {p.record.badges.length} / {badges.length}
          </small>
        </h3>
        <div className="title-list">{badges.map((b) => choice(b.name, b.description))}</div>
      </div>
    </Dialog>
  )
}

export function Report({ entry: m, close, footage }: { entry: Entry; close: () => void; footage?: Session }) {
  const [review, view] = useState(false)
  if (review && footage?.history?.steps.length && footage.s.winner)
    return <Review s={footage.s} history={footage.history} back={() => view(false)} />
  const board = cityBoard(m.board)
  const t = stageById(m.challenge?.id)
  const a = m.actions
  const rows = a
    ? ([
        ['行进站数', a.stops],
        ['换乘', a.changes],
        ['主动技能', a.skills],
        ['使用道具', a.cards],
        ['触发机会', a.finds],
        ['撤离', a.escapes],
        ['放圈与监听', a.probes],
        ['获得信号', a.locks],
        ['抓获', a.catches],
      ] as const)
    : []
  return (
    <Dialog title="战绩详情" close={close}>
      <div className={'scroll-inner recap track-' + m.result}>
        <div className="recap-info">
          <strong>{grades[m.result]}</strong>
          <span>
            <b>
              {board.title} · {modes[board.mode ?? 'full'].name}　{m.grade}
            </b>
            <small>
              <When at={m.at} /> · 第 {m.round} 轮{m.time ? ' · ' + displayDuration(m.time) : ''}
            </small>
            <small>
              {m.side === 'mixed' ? '双方真人' : teamName[m.side]}　逃方撤离 {m.escaped} / {m.runners}
            </small>
          </span>
        </div>
        <h3>
          <ShieldCheck size={17} />
          本机玩家
        </h3>
        <div className="recap-team">
          {m.actors.map((role) => (
            <span key={role} className={roles[role].side}>
              <Face id={role} />
              {roles[role].name}
            </span>
          ))}
        </div>
        {!!rows.length && (
          <div className="recap-stats">
            {rows.map(([label, value]) => (
              <span key={label}>
                <small>{label}</small>
                <b>{value}</b>
              </span>
            ))}
          </div>
        )}
        <h3>
          <Sparkles size={17} />
          已入账　{m.xp} XP　·　寻访券 × {m.passes}
        </h3>
        {m.payouts && <Loot value={m.payouts} labels />}
        {t && m.challenge && (
          <div className="record-stage">
            <b>
              主线 {t.id} · {t.title}　
              {m.challenge.earned ? stars(m.challenge.earned) + ' 星' : '主目标未达成'}
            </b>
            <small>
              {m.challenge.added ? '新增 ' + stars(m.challenge.added) + ' 星' : '本局没有新增星星'}
              {m.challenge.hero &&
                '　' +
                  roles[t.reward].name +
                  ' · ' +
                  ({ new: '新英雄', copy: '同名卡 +1', recycled: '已转为材料' } as const)[m.challenge.hero]}
            </small>
          </div>
        )}
        {m.badges?.map((name) => (
          <p key={name}>
            <Medal size={15} /> 荣誉 · {name}
          </p>
        ))}
        {m.tickets?.map((id) => (
          <p key={id}>
            <TicketCheck size={15} /> 委托 · {contracts.find((c) => c.id === id)?.name}
          </p>
        ))}
        {footage?.history?.steps.length && footage.s.winner ? (
          <button className="signal-btn" onClick={() => view(true)}>
            <Clapperboard size={16} />
            路线复盘
          </button>
        ) : (
          <small className="footage-note">
            本机未保留这一局的路线。可复盘当前结算和存档中最近 3 局有路线记录的比赛。
          </small>
        )}
      </div>
    </Dialog>
  )
}
