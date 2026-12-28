import { centerBlock, reachLabel } from '../../game/sight'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  CircleAlert,
  Dices,
  Flag,
  MapPin,
  Radar,
  Repeat2,
  RotateCcw,
  Swords,
  TicketCheck,
  TrainFront,
  Zap,
} from 'lucide-react'
import { castSkill, decide, move, probe, roll, useCard } from '../../game/engine'
import { coverage, footprint, price } from '../../game/intel'
import { score } from '../../game/score'
import { roles } from '../../game/roles'
import { cards } from '../../game/cards'
import { abilities } from '../../game/abilities'
import { dieSize } from '../../game/passives'
import type { GameState } from '../../game/types'
import { DieThrow } from '../Feedback'
import { tripForView, type Clip } from '../motion'
import { Face, ItemArt, pad, teamColor, teamName } from '../shared'
import { sound } from '../sfx'
import { asset } from '../assets'
import { TrainingBoard } from './TrainingBoard'
import { byId } from './collection'
import { trainingPrize, tutorialParts } from './campaign'
import { lessons } from './Story'
import { Loot } from './Resources'
import { instructions, itinerary, trainingBoard } from './training'
import type { Apply } from './useProfile'
import './tutorial.css'

type Academy = { apply: Apply; first: number; close: () => void; enabled: boolean; skin: string }
export function Tutorial({ first, ...props }: Academy) {
  const [part, open] = useState(first)
  const [attempt, again] = useState(0)
  return (
    <Lesson
      key={part + '-' + attempt}
      {...props}
      part={part}
      repeat={() => again((n) => n + 1)}
      next={() => (part === tutorialParts - 1 ? props.close() : open(part + 1))}
    />
  )
}
function Lesson({
  apply,
  close,
  part,
  enabled,
  skin,
  repeat,
  next,
}: Omit<Academy, 'first'> & { part: number; repeat: () => void; next: () => void }) {
  const [s, set] = useState(() => trainingBoard(part))
  const [index, update] = useState(0)
  const [hint, notify] = useState('')
  const [center, pick] = useState('')
  const [clip, play] = useState<Clip | null>(null)
  const [won, reward] = useState(false)
  const [rolling, toss] = useState(false)
  const [die, reveal] = useState(0)
  const timer = useRef(0)
  const deck = instructions[part],
    step = deck[index]
  const { action } = step
  const mentor = part === 2 ? 'dispatch' : 'guide'
  const done = action === 'done'
  const route = action === 'move' ? itinerary(s, part) : undefined
  const last = s.intel.reports.at(-1)
  const side = part === 2 ? 'hunter' : 'runner'
  const actor = s.players[side === 'runner' ? 0 : s.settings.runners + Number(!!last && action !== 'choice')]
  const locations = route ? [actor.station, ...route.path] : (clip?.stops ?? [])
  const outside = action === 'scan' && center ? centerBlock(s.map, actor, center) : ''
  const area = center && !outside ? footprint(s, { kind: 'focus', center }) : null
  const candidates = area ? coverage(s.map, area) : []
  const selected = ['南京东路', '豫园'].filter((n) => candidates.includes(n))
  const end = score(s)
  const panel = useRef<HTMLDivElement>(null)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close])
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0
  }, [index])
  function advance(after = s) {
    notify('')
    set(after)
    const final = deck[index + 1].action === 'done'
    if (final) {
      const { before, next } = apply({ type: 'lesson', part })
      reward(next.story.lesson > before.story.lesson)
    }
    update(index + 1)
    sound(final ? 'end' : after.usedCard || after.cast ? 'card' : 'select', enabled)
  }
  function station(name: string) {
    if (step.station !== name) {
      notify(
        step.station
          ? '这一步请选「' +
              step.station +
              '」。' +
              (s.players.some((p) => p.station === name && p.side !== side && p.side === 'hunter')
                ? '红方所在站不能穿过。'
                : '')
          : '按教练的提示完成当前操作。',
      )
      return
    }
    advance()
  }
  function throwDie() {
    if (rolling) return
    notify('')
    play(null)
    toss(true)
    sound('roll', enabled)
    const after = roll({ ...s, seed: side === 'hunter' ? 1 : 0 })
    timer.current = window.setTimeout(
      () => {
        reveal(after.die)
        toss(false)
        advance(after)
        timer.current = window.setTimeout(() => reveal(0), reduced ? 0 : 780)
      },
      reduced ? 0 : 580,
    )
  }
  function commit() {
    if (!route) return
    const after = move(s, route)
    play(tripForView(s, after, route, side, 1, actor.id))
    advance(after)
  }
  function focus(name: string) {
    pick(name)
    notify('')
  }
  function scan() {
    if (outside) return
    if (selected.length !== 2) {
      notify('尝试把两个目标站都放进圈里，点「南京东路」即可快速选中。')
      return
    }
    const updated = probe(s, { kind: 'focus', center })
    if (updated === s) return
    sound('scan', enabled)
    advance(updated)
  }
  function controls() {
    if (step.station)
      return (
        <div className="academy-help">
          <MapPin size={18} />
          在棋盘上点击「{step.station}」
        </div>
      )
    if (action === 'choice')
      return (
        <div className="academy-answers">
          {step.answers!.map((v, i) => (
            <button
              className="lesson-choice"
              key={i}
              data-answer={i}
              onClick={() => (i === step.correct ? advance() : notify(step.reason!))}
            >
              {v}
            </button>
          ))}
        </div>
      )
    if (action === 'roll')
      return (
        <button className="lesson-action" onClick={throwDie} disabled={rolling}>
          <Dices size={21} />
          {rolling ? '掷骰中' : '掷骰'}
          <small>1 – {dieSize(s)}</small>
        </button>
      )
    if (action === 'transfer' || action === 'decoy')
      return (
        <button className="lesson-action lesson-card" onClick={() => advance(useCard(s, action))}>
          <ItemArt id={action} />
          使用{cards[action].name}
        </button>
      )
    if (action === 'skill')
      return (
        <button className="lesson-action" onClick={() => advance(castSkill(s))}>
          <Zap size={19} />
          发动{abilities[actor.ability].name}
        </button>
      )
    if (action === 'move' && route)
      return (
        <button className="lesson-action" onClick={commit}>
          <TrainFront size={20} />
          确认前往{route.to}
          <small>{route.cost} 点</small>
        </button>
      )
    if (action === 'market')
      return (
        <div className="academy-options">
          {s.pending?.options.map((v, i) => (
            <button key={i} className="lesson-choice" onClick={() => advance(decide(s, i))}>
              <b>{v.label}</b>
              <small>{v.desc}</small>
            </button>
          ))}
        </div>
      )
    if (action === 'scope')
      return (
        <button className="lesson-action" onClick={() => advance()}>
          <Radar size={22} />
          打开扫描地图
        </button>
      )
    if (action === 'scan')
      return (
        <div className="academy-scanner">
          <div>
            {['南京东路', '豫园', '花桥'].map((n) => (
              <button
                key={n}
                data-center={n}
                className="lesson-choice"
                aria-pressed={center === n}
                onClick={() => focus(n)}
              >
                {n}
              </button>
            ))}
          </div>
          <small>
            {outside
              ? outside
              : center
                ? center + ' · 包含 ' + candidates.length + ' 站　目标 ' + selected.length + '/2'
                : '选定圆心后可以预览覆盖范围'}
          </small>
          <button className="lesson-action" disabled={!center || !!outside} onClick={scan}>
            <Radar size={20} />
            扫描并结束行动<small>−{price(s, 'focus')} 情报</small>
          </button>
        </div>
      )
    return (
      <button className="lesson-action" onClick={next}>
        {part < tutorialParts - 1 ? '下一节 · ' + lessons[part + 1][0] : '返回主线'}
        <ArrowRight size={17} />
      </button>
    )
  }
  return (
    <section className="academy" data-part={part} data-step={action} aria-label="第零章 · 实操教学">
      <img src={asset('concourse.webp')} alt="" className="academy-backdrop" />
      <div className="academy-top">
        <button className="leave-lesson" onClick={close} aria-label="返回主线">
          <ArrowLeft size={19} />
          主线
        </button>
        <div>
          <b>第零章　/　{lessons[part][0]}</b>
          <span>
            {s.map.title} · {part === 3 ? '花桥段' : '中心城区'}
          </span>
        </div>
        <div
          className="academy-progress"
          aria-label={'第 ' + (part + 1) + ' 节，共 ' + tutorialParts + ' 节'}
        >
          {lessons.map(([name], i) => (
            <span key={name} className={i === part ? 'on' : i < part ? 'past' : ''}>
              {i < part ? <Check size={14} /> : pad(i + 1)}
              <b>{name}</b>
            </span>
          ))}
        </div>
        <button onClick={repeat} aria-label="重练本节" title="重练本节">
          <RotateCcw size={17} />
          <span>重练本节</span>
        </button>
      </div>
      <div className="academy-content">
        <div className="academy-map">
          <div className="practice-info">
            <Face id={actor.role} />
            <b style={{ color: teamColor[side] }}>
              {roles[actor.role].name} · {teamName[side]}
            </b>
            <span>第 {s.round} 轮</span>
            <span className="practice-points">
              {side === 'hunter' && (
                <>
                  <Radar size={16} />
                  {s.intel.energy} 情报
                </>
              )}
              <Dices size={17} />
              {s.phase === 'move' ? s.points + ' 点' : s.phase === 'end' ? '结算' : '–'}
            </span>
          </div>
          <div className="lesson-playfield">
            <TrainingBoard
              s={s}
              part={part}
              prompt={step}
              route={locations}
              active={actor.id}
              clip={clip}
              onStation={station}
              center={center}
              choose={focus}
            />
            {(rolling || die > 0) && (
              <DieThrow die={rolling ? 0 : die} max={dieSize(s)} skin={byId[skin] ?? byId.taxi} />
            )}
          </div>
          <div className="practice-readout" aria-live="polite">
            {route ? (
              <>
                <TrainFront size={17} />
                {locations.map((n, i) => (
                  <span key={n}>
                    {i > 0 && <ChevronRight size={15} />}
                    {n}
                  </span>
                ))}
              </>
            ) : part === 3 ? (
              <>
                <Flag size={17} />
                已撤离 {end.escaped} / {end.total}
                <span>被捕 {end.caught}</span>
                <b>{s.winner ? end.grade : '多数需 ' + end.majority + ' 人'}</b>
              </>
            ) : last ? (
              <>
                <Radar size={17} />
                {last.center} · {last.count} 个信号<span>消耗 {last.cost} 情报</span>
                <b>{done ? '抓获 1 人' : '全队第 ' + s.intel.next + ' 轮可用'}</b>
              </>
            ) : part === 2 ? (
              <>
                <Swords size={17} />
                追方视角　<span>{reachLabel(actor.role, s.map)}</span>
              </>
            ) : part === 1 ? (
              <>
                <Zap size={17} />
                {actor.hidden ? '已隐身' : s.cast ? '移动后隐身' : '夜行衣就绪'}
                <span>{s.intel.echoes.length ? '假人已放置' : '全息假人 × 1'}</span>
                <b>{actor.ready > s.round ? '技能第 ' + actor.ready + ' 轮可用' : ''}</b>
              </>
            ) : (
              <>
                <Repeat2 size={18} />2 号线 → 10 号线
                <span>{done || s.usedCard ? '换乘费已免' : '换乘费 1 点'}</span>
                <b>联络 {actor.visits.length} / 1</b>
              </>
            )}
          </div>
        </div>
        <div className="academy-coach" ref={panel}>
          <div className="coach-stage">
            <div className="academy-trainer">
              <Face id={mentor} />
              <b>
                {roles[mentor].name}　·　{done ? '训练完成' : '教练'}
              </b>
              <span>
                {pad(index + 1)} / {pad(deck.length)}
              </span>
            </div>
            <div className="training-meter">
              {deck.map((_, i) => (
                <i className={i <= index ? 'lit' : ''} key={i} />
              ))}
            </div>
          </div>
          <div className="academy-advice" key={action + index} aria-live="polite">
            <h1>{step.title}</h1>
            <p>{step.detail}</p>
            {done && (
              <div className="academy-clear">
                <Check size={17} />
                {won ? '进度已记录' : '本节练习完成'}
              </div>
            )}
            {done && part === tutorialParts - 1 && won && (
              <div className="academy-gift">
                <TicketCheck size={17} />
                飞影特员卡 ×1
                <Loot value={trainingPrize} />
              </div>
            )}
            {hint && (
              <span className="academy-hint">
                <CircleAlert size={16} />
                {hint}
              </span>
            )}
          </div>
          <div className="academy-controls" key={index}>
            {controls()}
          </div>
        </div>
      </div>
    </section>
  )
}
