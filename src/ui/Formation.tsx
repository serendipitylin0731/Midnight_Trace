import { allowedLineup, hasBond, type Roster } from '../game/availability'
import { useState } from 'react'
import { Bookmark, LockKeyhole } from 'lucide-react'
import { TeamBook } from './TeamBook'
import { stageFormation } from './teams'
import { ArrowLeftRight, ArrowRight, ChevronLeft, Link2, RotateCcw, Shuffle } from 'lucide-react'
import { equipped, abilities } from '../game/abilities'
import { pairing, linkActive } from '../game/links'
import { draftLineup, switchSeats } from '../game/lineup'
import { roles, organizations } from '../game/roles'
import type { Settings, Side } from '../game/types'
import { seats } from './session'
import { Dialog, Face, teamColor, teamName } from './shared'
import './formation.css'

interface Props {
  humans: string[]
  roster: Roster
  settings: Settings
  initial: Side
  close: () => void
  apply: (s: Settings) => void
}
export function Formation({ humans, roster, settings, initial, close, apply }: Props) {
  const [s, change] = useState(settings)
  const [book, browse] = useState(false)
  const side = initial
  const [pick, choose] = useState<number | null>(null)
  const [message, say] = useState('')
  const [preview, focus] = useState(0)
  const team = seats(s).filter((p) => p.side === side)
  const pairs = team.map((p, i) => {
    const q = team[(i + 1) % team.length]
    const role = roles[p.role],
      other = roles[q.role]
    const link = pairing(p.role, q.role)!
    const ability = abilities[equipped(p.role, s.abilities?.[p.id])]
    return { role, other, p, q, link, ability, unlocked: hasBond(roster, p.role, q.role) }
  })
  const rounds = Array.from({ length: Math.min(8, s.rounds) }, (_, i) => i + 1)
  function chooseSeat(i: number) {
    say('')
    if (pick === null || pick === i) {
      choose(pick === null ? i : null)
      return
    }
    if (
      (humans.includes(team[i].id) && !roster[team[pick].role]) ||
      (humans.includes(team[pick].id) && !roster[team[i].role])
    ) {
      say('玩家席位只能使用已拥有的特员')
      choose(null)
      return
    }
    change(switchSeats(s, side, pick, i))
    say(pairs[pick].role.name + ' 与 ' + pairs[i].role.name + ' 已换位')
    choose(null)
  }
  if (book)
    return (
      <TeamBook
        roster={roster}
        settings={s}
        side={side}
        back={() => browse(false)}
        load={(card) => {
          change(allowedLineup(stageFormation(s, card), roster, humans))
          choose(null)
          say('已载入「' + card.name + '」，确认编排后应用')
          browse(false)
        }}
      />
    )
  return (
    <Dialog title="联动编排" close={close} wide>
      <div className="tactics-tools">
        <b style={{ color: teamColor[side] }}>{teamName[side]} · 队内可见</b>
        <button className="link-btn to-book" onClick={() => browse(true)}>
          <Bookmark size={15} />
          常用阵容
        </button>
        <button
          className="link-btn"
          onClick={() => {
            change(
              draftLineup(
                s,
                Math.floor(Math.random() * 4294967296),
                side === 'runner' ? 'hunter' : 'runner',
                roster,
                humans,
              ),
            )
            choose(null)
            say('已重抽' + teamName[side] + '的特员与主动技能')
          }}
        >
          <Shuffle size={15} />
          随机本方
        </button>
      </div>
      <div className="scroll-inner formation">
        <p>每席与下一席搭档，末席接回首席。点两行可交换特员和主动技能，玩家与 AI 的席位不变。</p>
        <div className="formation-schedule" aria-label="各轮预计触发联动人数">
          <b>
            选轮次
            <br />
            看联动
          </b>
          {rounds.map((r) => {
            const n = pairs.filter((x) => x.unlocked && linkActive(x.link, r)).length
            return (
              <button
                key={r}
                aria-pressed={preview === r}
                aria-label={'第 ' + r + ' 轮有 ' + n + ' 人可触发联动'}
                onClick={() => focus(r === preview ? 0 : r)}
                className={n ? 'lit' : ''}
              >
                <small>R{r}</small>
                <em style={{ color: n ? teamColor[side] : undefined }}>{n}</em>
                <i style={{ width: (n / team.length) * 100 + '%', background: teamColor[side] }} />
              </button>
            )
          })}
        </div>
        <div className="pair-list">
          {pairs.map(({ p, q, role, other, ability, link, unlocked }, i) => {
            const org = organizations[role.org],
              target = organizations[other.org]
            return (
              <button
                key={p.role}
                aria-pressed={pick === i}
                className={
                  'pair-seat' +
                  (pick === i ? ' selected' : '') +
                  (pick !== null ? ' choosing' : '') +
                  (preview && (!unlocked || !linkActive(link, preview)) ? ' dim-pair' : '')
                }
                onClick={() => chooseSeat(i)}
              >
                <span className="pair-actor">
                  <i>{i + 1}</i>
                  <Face id={p.role} />
                  <span>
                    <b>{role.name}</b>
                    <small style={{ color: org.color }}>{org.name}</small>
                  </span>
                </span>
                <span className="pair-link" data-unlocked={unlocked}>
                  <span>
                    {unlocked ? <Link2 size={14} /> : <LockKeyhole size={14} />}
                    <b>{link.name}</b>
                    <small>
                      {unlocked ? '已激活' : '未激活'} · 第 {link.first} 轮起 · 每 {link.every} 轮
                    </small>
                  </span>
                  <span>{link.desc}</span>
                </span>
                <span className="pair-end">
                  <span>
                    <ArrowRight size={14} />
                    <Face id={q.role} />
                    {other.name}
                  </span>
                  <small style={{ color: target.color }}>{target.name}</small>
                </span>
                <span className="pair-ability">主动 · {ability.name}</span>
                <ArrowLeftRight size={16} className="switch-hint" />
              </button>
            )
          })}
        </div>
        <p className="formation-confirm" role="status">
          {pick === null
            ? message || '只触发本席已激活的特性，搭档离场后仍有效。可在「特员档案 → 组织搭档」用同名卡激活。'
            : '已选 ' + pairs[pick].role.name + '。点另一行换位，再点此行取消。'}
        </p>
      </div>
      <div className="dialog-foot formation-foot">
        <button className="link-btn" onClick={close}>
          <ChevronLeft size={16} />
          返回
        </button>
        <button
          className="secondary"
          onClick={() => {
            change(settings)
            choose(null)
            say('两队均已恢复到编排前')
          }}
        >
          <RotateCcw size={15} />
          撤销全部
        </button>
        <button className="primary" onClick={() => apply(s)}>
          确认编排 <ArrowRight size={16} />
        </button>
      </div>
    </Dialog>
  )
}
