import { useState, type KeyboardEvent } from 'react'
import { Check, CalendarCheck, ChevronsRight, CalendarDays } from 'lucide-react'
import { asset } from '../assets'
import { Dialog, pad } from '../shared'
import { sound } from '../sfx'
import type { HubState } from './Kit'
import { Coin, Loot, MaterialIcon } from './Resources'
import { SupplyArt } from './SupplyArt'
import { stockEntries, materialById } from './materials'
import { attendanceGifts, attendanceXP, calendar } from './calendar'
import { cityScene } from './cities'
import './attendance.css'

type Props = Pick<HubState, 'profile' | 'apply' | 'soundOn'> & { board: string; close: () => void }

export function Attendance({ profile: p, apply, soundOn, board, close }: Props) {
  const today = p.day.key
  const [message, note] = useState('')
  const { year, month, date, first, length, offset } = calendar(today)
  // A preview of another day expires at midnight, even within the same month.
  const [preview, setPreview] = useState({ today, day: today })
  const chosen = preview.today === today ? preview.day : today
  const inspect = (day: number) => setPreview({ today, day })
  const signed = p.signIns.includes(today)
  const selected = chosen - first + 1
  const status = (day: number) =>
    p.signIns.includes(day) ? '已签到' : day === today ? '今日可领' : day < today ? '已错过' : '未到站'
  function navigate(event: KeyboardEvent<HTMLButtonElement>, day: number) {
    const steps: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
      Home: first - day,
      End: first + length - day - 1,
    }
    if (!Object.hasOwn(steps, event.key)) return
    event.preventDefault()
    const target = Math.max(first, Math.min(first + length - 1, day + steps[event.key]))
    inspect(target)
    event.currentTarget.parentElement
      ?.querySelector<HTMLButtonElement>('[data-date="' + (target - first + 1) + '"]')
      ?.focus({ preventScroll: true })
  }
  function collect() {
    const { award, next } = apply({ type: 'attend', day: today })
    if (award) sound('card', soundOn)
    else if (today !== next.day.key) note('已跨日，请领取今天的补给')
    else if (!next.signIns.includes(today)) note('签到日期与北京时间不符，请联网校时后重试')
    inspect(today)
  }
  return (
    <Dialog
      wide
      title="每月签到"
      close={close}
      actions={
        <div className="attendance-status" title="每天北京时间零点刷新">
          <CalendarDays />
          本月已签到 <strong>{p.signIns.length}</strong> 天
        </div>
      }
    >
      <div className="calendar-sheet">
        <aside className="monthly-pass">
          <img className="pass-art" alt="" src={asset(cityScene(board).file)} />
          <div className="pass-date">
            <span className="ticket-bars" aria-hidden="true" />
            <b>{pad(month)}</b>
            <span>
              {year}
              <small>月 票</small>
            </span>
          </div>
          <section aria-live="polite">
            <h2>
              {month} 月 {selected} 日 <small>{status(chosen)}</small>
            </h2>
            <Loot labels value={attendanceGifts(selected)} />
            <span className="pass-xp">生涯经验 +{attendanceXP}</span>
          </section>
          <button
            className={chosen === today ? 'signal-btn' : 'metal-btn'}
            data-attend
            disabled={chosen === today && signed}
            onClick={chosen === today ? collect : () => inspect(today)}
          >
            {chosen !== today ? (
              <>
                <CalendarDays />
                返回今天
              </>
            ) : signed ? (
              <>
                <Check />
                今日已签到
              </>
            ) : (
              <>
                <CalendarCheck />
                领取今日补给
                <ChevronsRight />
              </>
            )}
          </button>
        </aside>
        <div className="datebook">
          <div className="weekday">
            {Array.from('一二三四五六日', (d) => (
              <span key={d}>周{d}</span>
            ))}
          </div>
          <div
            className="days"
            style={{ gridTemplateRows: 'repeat(' + Math.ceil((offset + length) / 7) + ',minmax(0,1fr))' }}
          >
            {Array.from({ length }, (_, i) => {
              const day = i + first,
                n = i + 1
              const bonus = attendanceGifts(n),
                item = stockEntries(bonus.stock)[0]?.[0]
              const special = !!item || !!bonus.chips
              const done = p.signIns.includes(day)
              const label =
                month +
                '月' +
                n +
                '日 · ' +
                status(day) +
                (item ? ' · ' + materialById[item].name : bonus.chips ? ' · 进阶芯片' : '')
              return (
                <button
                  key={day}
                  className={done ? 'stamped' : day < today ? 'missed' : special ? 'boost' : ''}
                  title={label}
                  aria-label={label}
                  aria-pressed={chosen === day}
                  aria-current={day === today ? 'date' : undefined}
                  data-date={n}
                  tabIndex={chosen === day ? 0 : -1}
                  onKeyDown={(e) => navigate(e, day)}
                  style={{ gridColumnStart: i === 0 ? offset + 1 : undefined }}
                  onClick={day === today && !done ? collect : () => inspect(day)}
                >
                  <b>{pad(n)}</b>
                  {day === today && <em>{done ? '已领' : '领取'}</em>}
                  <span className="day-item">
                    {item ? <MaterialIcon id={item} /> : bonus.chips ? <SupplyArt kind="chips" /> : <Coin />}
                  </span>
                  {done && (
                    <span className="day-stamp">
                      <Check strokeWidth={3.4} />
                    </span>
                  )}
                </button>
              )
            })}
          </div>
          <footer>
            <span>
              <i />
              {date} 日 · {status(today)}
            </span>
            <small role="status">{message || '北京时间 0 点更新，当日有效'}</small>
          </footer>
        </div>
      </div>
    </Dialog>
  )
}
