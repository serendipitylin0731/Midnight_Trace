import { useCallback, useState, type CSSProperties } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Crown,
  History,
  GalleryHorizontalEnd,
  ChevronLeft,
  RefreshCw,
  Search,
  Target,
  TicketCheck,
  Zap,
} from 'lucide-react'
import { roles, roleIds, organizations } from '../../game/roles'
import type { Side } from '../../game/types'
import { abilities } from '../../game/abilities'
import { Dialog, Face, teamName, pad } from '../shared'
import { sound } from '../sfx'
import { DrawRoom } from './DrawRoom'
import { PassIcon } from './Resources'
import { When, type HubState } from './Kit'
import { asset } from '../assets'
import { Admission } from './Admission'
import { profiles } from './profiles'
import { PoolHeading, type Pool, type PoolChoice } from './PoolHeading'
import { HeroTile, tone, Costs } from './Barracks'
import { type RecruitDrop, type Heroes, guarantee, focusChance, readyUpgrade, bonus } from './heroes'

const results = { new: '新特员', copy: '同名卡 +1', recycled: '转为材料' }

function Chances({ h, side, close }: { h: Heroes; side: Side; close: () => void }) {
  const target = h.target[side]
  const count = roleIds(side).length
  const left = guarantee - h.misses[side]
  return (
    <Dialog title={teamName[side] + '招募 · 概率公示'} close={close}>
      <div className="scroll-inner pull-notes hero-odds">
        <p>
          每次消耗 1 张招募券，获得 1 张{teamName[side]}
          特员卡。十连逐张结算，概率与单抽一致。特员皮肤与站台背景使用独立的寻访券。
        </p>
        <h3>下一抽</h3>
        <div className="rate-table">
          <span>指定 · {roles[target].name}</span>
          <b>{left === 1 ? 100 : focusChance}%</b>
          <span>其余 {count - 1} 人均分</span>
          <b>{left === 1 ? '0' : ((100 - focusChance) / (count - 1)).toFixed(3)}% / 人</b>
        </div>
        <h3>定向招募</h3>
        <p>
          普通抽取中目标概率为 {focusChance}%。连续 {guarantee - 1}{' '}
          抽未获得指定特员，下一抽必得。抽到后重新计数。两个阵营单独累计，更换目标保留进度。再抽 {left}{' '}
          次内必得{roles[target].name}。
        </p>
        <h3>特员与同名卡</h3>
        <p>
          首次获得特员可立即上阵。重复卡用于该特员升级，持有数量足够升至满级后，多出的每张卡自动兑换{' '}
          {bonus.manuals} 本训练手册。进阶芯片通过每日前两局真人对局与第零章首通获得。
        </p>
        <h3>招募券来源</h3>
        <p>完成任务、主线或真人参与的完整对局均可获得招募券。所有奖励仅在本机生效。</p>
      </div>
    </Dialog>
  )
}

function HistoryLog({ h, close }: { h: Heroes; close: () => void }) {
  return (
    <Dialog title="特员招募记录" close={close}>
      <div className="scroll-inner pull-notes">
        <p>累计招募 {h.total} 次，保留最近 50 次两个阵营的记录。</p>
        {!h.journal.length && (
          <div className="empty-log">
            <History />
            还没有招募记录
          </div>
        )}
        {h.journal.map((d) => (
          <div className="recruit-record" key={d.number} style={tone(d.id)}>
            <Face id={d.id} />
            <span>
              <b>{roles[d.id].name}</b>　
              {d.guaranteed ? '保底' : d.target ? '定向' : teamName[roles[d.id].side]}
            </span>
            <strong>{results[d.result]}</strong>
            <When at={d.at} />
          </div>
        ))}
      </div>
    </Dialog>
  )
}
function Picker({
  h,
  side,
  close,
  set,
}: {
  h: Heroes
  side: Side
  close: () => void
  set: (id: string) => void
}) {
  const [text, search] = useState('')
  const list = roleIds(side).filter((id) =>
    (roles[id].name + organizations[roles[id].org].name).includes(text.trim()),
  )
  return (
    <Dialog title={'选择招募目标 · ' + teamName[side]} wide close={close}>
      <div className="scroll-inner target-list">
        <div className="target-bar">
          <p>更换目标保留保底进度</p>
          <label className="target-search">
            <Search size={15} />
            <input
              aria-label="搜索招募目标"
              value={text}
              placeholder="特员名或组织"
              onChange={(e) => search(e.target.value)}
            />
          </label>
        </div>
        <div className="hero-grid">
          {list.map((id) => (
            <HeroTile key={id} id={id} heroes={h} onClick={() => set(id)} selected={h.target[side] === id} />
          ))}
        </div>
        {!list.length && <div className="empty-log">未找到匹配的特员</div>}
      </div>
    </Dialog>
  )
}

function Recruited({
  drops,
  close,
  hub,
  again,
  target,
}: {
  drops: RecruitDrop[]
  close: () => void
  hub: HubState
  again: () => void
  target: string
}) {
  const [view, show] = useState<'start' | 'review' | 'summary'>(() =>
    matchMedia('(prefers-reduced-motion: reduce)').matches ? 'summary' : 'start',
  )
  const open = view === 'summary'
  const finish = useCallback(() => show('summary'), [])
  const highlights = drops.filter((d) => d.target)
  const fresh = drops.filter((d) => d.result === 'new')
  const h = hub.profile.heroes
  const primary = highlights.length ? target : (fresh[0] ?? drops[0]).id
  return (
    <Dialog
      title={open ? '招募结果' : view === 'review' ? '招募回顾' : '专列进站'}
      wide
      close={close}
      actions={
        open ? (
          <div className="review-line">
            <b className="lucky-label">{fresh.length} 名新特员</b>
            <button className="review-ticket" onClick={() => show('review')}>
              <GalleryHorizontalEnd size={15} />
              回看
            </button>
          </div>
        ) : undefined
      }
    >
      {!open ? (
        <Admission drops={drops} skip={finish} soundOn={hub.soundOn} review={view === 'review'} />
      ) : (
        <div className="scroll-inner pull-result arrivals">
          <div className={'hero-drops' + (drops.length === 1 ? ' single' : '')}>
            {drops.map((d, i) => (
              <button
                key={d.number}
                className={'arrival-card' + (d.target ? ' on-target' : '')}
                style={{ ...tone(d.id), animationDelay: Math.min(0.65, 0.08 * i) + 's' }}
                onClick={() => hub.go('heroes', d.id)}
              >
                <Face id={d.id} />
                <b>{roles[d.id].name}</b>
                <small className={'got-' + d.result}>{results[d.result]}</small>
                {d.target && (
                  <em>
                    <Crown size={13} />
                    {d.guaranteed ? '保底' : '定向'}
                  </em>
                )}
              </button>
            ))}
          </div>
          <div className="arrival-footer">
            <p>
              {highlights.length
                ? '定向获得 ' + roles[target].name + ' ×' + highlights.length
                : '再招募 ' + (guarantee - h.misses[roles[target].side]) + ' 次内必得 ' + roles[target].name}
            </p>
            <button className="metal-btn" onClick={close}>
              完成
            </button>
            {h.tickets >= drops.length && (
              <button className="metal-btn" onClick={again}>
                再招募 {drops.length} 次
              </button>
            )}
            <button className="signal-btn" onClick={() => hub.go('heroes', primary)}>
              {readyUpgrade(h, primary) ? '前往升级' : '特员档案'}
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}
    </Dialog>
  )
}

function Recruit(hub: HubState & PoolChoice & { side: Side }) {
  const { side, go, apply, note, soundOn, choosePool } = hub
  const h = hub.profile.heroes,
    target = h.target[side]
  const hero = roles[target],
    org = organizations[hero.org],
    unit = h.units[target]
  const others = roleIds(side).filter((id) => id !== target)
  const left = guarantee - h.misses[side]
  const [dialog, to] = useState('')
  const close = () => to('')
  const [batch, reveal] = useState<{ drops: RecruitDrop[]; target: string }>()
  function recruit(count: 1 | 10) {
    const { before, next } = apply({ type: 'recruit', side, count, target, expectedTotal: h.total })
    if (before.heroes.total === next.heroes.total) {
      note('已同步本机进度，请确认招募目标和余额')
      reveal(undefined)
      return
    }
    sound('scan', soundOn)
    reveal({ drops: next.heroes.journal.slice(0, count).reverse(), target })
  }
  function shift(n: number) {
    const list = roleIds(side)
    setTarget(list[(list.indexOf(target) + n + list.length) % list.length])
  }
  function setTarget(id: string) {
    apply({ type: 'target', id })
    close()
    sound('select', soundOn)
  }
  return (
    <section className={'hub-screen recruit-room recruit-' + side} style={tone(target)}>
      <PoolHeading
        pool={side}
        choosePool={choosePool}
        go={go}
        rules={() => to('rules')}
        history={() => to('history')}
      />
      <div className="recruit-stage">
        <img className="pool-painting" key={side} src={asset('recruit-' + side + '.webp')} alt="" />
        <div className="recruit-decoration" />
        <div className="recruit-portraits" key={target}>
          <span className="recruit-orbit" />
          <span className="recruit-orbit thin" />
          {[-1, 1].map((sign, i) => (
            <span key={i} className="recruit-backed" style={{ '--sign': sign } as CSSProperties}>
              <Face id={others[side === 'runner' ? 3 + i * 14 : 5 + i * 12]} />
            </span>
          ))}
          <button
            className="recruit-center"
            onClick={() => hub.preview(target)}
            aria-label={'查看 ' + hero.name + ' 的 3D 模型'}
          >
            <Face id={target} />
            <strong>
              {org.name}　/　{pad(roleIds(side).indexOf(target) + 1)}
            </strong>
            <span>
              3D <ArrowUpRight size={14} />
            </span>
          </button>
        </div>
        <div className="recruit-copy">
          <span className="target-badge">
            <Target size={16} />
            {teamName[side]} · 定向招募
          </span>
          <h1>{hero.name}</h1>
          <p className="role-caption">{profiles[target][0]}</p>
          <div className="featured-org">
            <b>{org.name}</b>
            {unit ? '已拥有　Lv.' + unit.level : '尚未拥有'}
          </div>
          <div className="switch-target">
            <button aria-label="上一位招募目标" onClick={() => shift(-1)}>
              <ChevronLeft size={16} />
            </button>
            <button className="recruit-change metal-btn" onClick={() => to('target')}>
              <RefreshCw size={15} />
              更换目标
            </button>
            <button aria-label="下一位招募目标" onClick={() => shift(1)}>
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="target-skill">
            <b>
              <Zap size={16} />
              {abilities[target].name}
            </b>
            <p>{abilities[target].desc}</p>
          </div>
          <button className="target-more" onClick={() => go('heroes', target)}>
            查看特员档案 <ChevronRight size={16} />
          </button>
        </div>
        <div className="recruit-panel">
          <div className="recruit-status">
            <span>
              本池仅出 {others.length + 1} 名{teamName[side]}特员
            </span>
            <div className="recruit-progress">
              再抽 <b>{left}</b> 次内必得 <strong>{hero.name}</strong>
            </div>
            <div className="recruit-gauge">
              {Array.from({ length: guarantee }, (_, i) => (
                <i key={i} className={i < h.misses[side] ? 'filled' : ''} />
              ))}
            </div>
            <small>下次定向概率 {left === 1 ? 100 : focusChance}%　·　更换目标保留进度</small>
          </div>
          {unit && unit.level < 5 && (
            <div className="current-cost">
              <b>下次升级所需</b>
              <Costs id={target} h={h} />
            </div>
          )}
          <button className="recruit-funds" onClick={() => go('tasks')}>
            <TicketCheck size={17} /> 招募券 {h.tickets}
            <ChevronRight size={14} />
          </button>
          <div className="recruit-buttons">
            {([1, 10] as const).map((n) => (
              <button
                key={n}
                className={n === 1 ? 'metal-btn pull-one' : 'signal-btn pull-ten'}
                onClick={() => recruit(n)}
                disabled={h.tickets < n}
              >
                {n === 1 ? '单抽' : '十连抽'}
                <span>
                  <PassIcon />× {n}
                </span>
              </button>
            ))}
          </div>
          {h.tickets < 10 && (
            <button className="fund-route" onClick={() => go('tasks')}>
              完成任务赚取招募券
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>
      {dialog === 'rules' && <Chances h={h} side={side} close={close} />}
      {dialog === 'history' && <HistoryLog h={h} close={close} />}
      {dialog === 'target' && <Picker h={h} side={side} close={close} set={setTarget} />}
      {batch && (
        <Recruited
          key={batch.drops[0].number}
          drops={batch.drops}
          close={() => reveal(undefined)}
          hub={hub}
          again={() => {
            if (batch.target !== target) {
              reveal(undefined)
              note('招募目标已变化，请重新确认')
              return
            }
            recruit(batch.drops.length as 1 | 10)
          }}
          target={batch.target}
        />
      )}
    </section>
  )
}
export function PoolPage({ start, ...hub }: HubState & { start?: string }) {
  const [pool, choosePool] = useState<Pool>(start === 'cosmetic' || start === 'hunter' ? start : 'runner')
  return pool === 'cosmetic' ? (
    <DrawRoom {...hub} choosePool={choosePool} />
  ) : (
    <Recruit {...hub} side={pool} choosePool={choosePool} />
  )
}
