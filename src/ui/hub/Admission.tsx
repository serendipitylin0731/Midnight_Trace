import { useEffect, useState, type CSSProperties } from 'react'
import { ArrowRight, Check, ChevronLeft, ChevronRight, FastForward, Layers3, Zap } from 'lucide-react'
import { abilities } from '../../game/abilities'
import { roles, organizations } from '../../game/roles'
import { Face, pad, teamName } from '../shared'
import { beginner } from './banners'
import { currencies } from './store'
import { useTicketTime } from './localClock'
import { asset } from '../assets'
import { sound } from '../sfx'
import { bonus, type RecruitDrop } from './heroes'
import { profiles, badgeCode } from './profiles'
import { tone } from './Barracks'
import './admission.css'

function TicketTime() {
  const time = useTicketTime()
  return <time dateTime={time}>{time}</time>
}

// Reveals only read an already recorded draw. A skipped or replayed ticket
// cannot repeat spending, roll a new result, or alter a pity counter.
export function Admission({
  drops,
  skip,
  soundOn,
  review,
}: {
  drops: RecruitDrop[]
  skip: () => void
  soundOn: boolean
  review: boolean
}) {
  const [manual, inspect] = useState(review)
  const [cursor, move] = useState(() => (review ? 0 : -1))
  const featured = drops.findIndex((d) => d.target && d.result === 'new')
  const premiere =
    featured >= 0
      ? featured
      : Math.max(
          0,
          drops.findIndex((d) => d.result === 'new' || d.target),
        )
  const standby = cursor < 0
  const i = standby ? premiere : cursor
  const entry = drops[i]
  const role = roles[entry.id]
  const banner = asset('recruit-' + role.side + '.webp')
  const org = organizations[role.org]
  const file = profiles[entry.id]
  const skill = abilities[entry.id]
  const last = i === drops.length - 1
  const special = entry.target || entry.result === 'new'
  useEffect(() => {
    if (manual) return
    const tick = window.setTimeout(
      () => {
        if (standby) {
          move(premiere)
          sound(special ? 'end' : 'card', soundOn)
        } else skip()
      },
      standby ? 1260 : 2420,
    )
    return () => window.clearTimeout(tick)
  }, [manual, standby, premiere, skip, special, soundOn])
  function choose(n: number) {
    move(n)
    inspect(true)
    sound('card', soundOn)
  }
  return (
    <section className={'admission' + (special ? ' highlight' : '')} style={tone(entry.id)}>
      <img className="admission-back" src={banner} alt="" />
      <div className="streaks" aria-hidden>
        {Array.from({ length: 14 }, (_, j) => (
          <i
            key={j}
            style={
              {
                '--y': ((j * 23) % 100) + '%',
                '--delay': -(j * 0.12) + 's',
                '--length': 4 + ((j * 5) % 27) + '%',
              } as CSSProperties
            }
          />
        ))}
      </div>
      {standby ? (
        <div className="admission-check">
          <button className="rail-ticket" aria-label="检票并逐张查看" onClick={() => choose(0)}>
            <span>
              <b>
                <img width={26} height={26} src={asset('mark.svg')} alt="" />
                零时暗线
              </b>
              <span>{drops[0].banner === beginner.id ? '初见专列' : teamName[role.side] + '专列'}</span>
            </span>
            <strong>{currencies.tickets}</strong>
            <small>
              NO. {String(drops[0].number).padStart(6, '0')}　/　{pad(drops.length)} 席
            </small>
            <TicketTime />
            <span className="ticket-code" />
            <i>
              <Check size={32} />
            </i>
          </button>
          <span className="scan-strip" />
          <span className="check-hint">轻触车票，逐张查看</span>
        </div>
      ) : (
        <>
          <div className="arrival-spot" key={entry.number}>
            <div className="spot-portrait">
              <Face id={entry.id} />
              <span>{badgeCode(entry.id)}</span>
            </div>
            <div className="spot-copy">
              <span>
                <b>
                  {entry.result === 'new'
                    ? '首次加入'
                    : entry.result === 'copy'
                      ? '同名卡 +1'
                      : '手册 +' + bonus.manuals + ' · 芯片 +' + bonus.chips}
                </b>
                {role.rank} {entry.target ? 'UP' : ''} {entry.guaranteed ? '保底' : ''}
              </span>
              <h1>{role.name}</h1>
              <strong>
                {org.name}　/　{file[0]}
              </strong>
              <p>“{file[1]}”</p>
              <div>
                <b>
                  <Zap size={14} />
                  {skill.name}
                </b>
                <small>{skill.desc}</small>
              </div>
            </div>
          </div>
          <div className="ticket-controls">
            {manual ? (
              <button
                className="metal-btn rewind-ticket"
                disabled={!i}
                onClick={() => choose(i - 1)}
                aria-label="上一张"
              >
                <ChevronLeft size={18} />
              </button>
            ) : (
              <button className="metal-btn" onClick={() => choose(0)}>
                <Layers3 size={15} />
                {drops.length === 1 ? '停留查看' : '逐张查看'}
              </button>
            )}
            <div className="ticket-tabs" role="group" aria-label="本次招募顺序">
              {drops.map((d, j) => (
                <button
                  className={d.target ? 'hit' : ''}
                  aria-pressed={i === j}
                  key={d.number}
                  onClick={() => choose(j)}
                  aria-label={'第 ' + (j + 1) + ' 张 · ' + roles[d.id].name}
                >
                  <Face id={d.id} />
                </button>
              ))}
            </div>
            <button
              className="signal-btn next-ticket"
              onClick={() => (manual && !last ? choose(i + 1) : skip())}
            >
              {manual && !last ? '下一张' : '结果总览'}
              <ArrowRight size={15} />
            </button>
          </div>
        </>
      )}
      <button className="metal-btn skip-drop" onClick={skip}>
        {manual ? '总览' : '跳过'} <FastForward size={14} />
      </button>
    </section>
  )
}
