import {
  BellRing,
  ChevronRight,
  Megaphone,
  Clock3,
  TicketCheck,
  ArrowRight,
  DoorOpen,
  Route,
  Radio,
} from 'lucide-react'
import { bulletin } from '../game/operations'
import { modes } from '../maps/catalog'
import { IncidentArt } from './Illustrations'
import { Dialog } from './shared'
import type { GameState } from '../game/types'
import './dispatch.css'

export function DispatchButton({ s, open }: { s: GameState; open: () => void }) {
  const notice = s.ops.now ?? s.ops.next
  const text = notice ? bulletin(s, notice) : null
  const shift = s.ops.shift
  const changing = shift?.closing.length && shift.round === s.round + 1
  return (
    <button
      className={'hud dispatch-button' + (s.ops.now ? ' live' : '')}
      aria-label="行车通告"
      onClick={open}
      title={text?.desc ?? '查看本城规则与线路动态'}
    >
      <Radio size={17} />
      <span key={s.round}>
        {changing ? '下轮改道' : notice && !s.ops.now ? 'R' + notice.round + ' · ' : ''}
        {!changing && (text?.name ?? modes[s.map.mode ?? 'full'].name)}
      </span>
      <ChevronRight size={14} />
    </button>
  )
}
export function Dispatch({
  s,
  close,
  choose,
  routes,
}: {
  s: GameState
  close: () => void
  choose: (n: string) => void
  routes: () => void
}) {
  const { now, next, shift, checkpoints } = s.ops
  const mode = modes[s.map.mode ?? 'full']
  return (
    <Dialog title={s.map.title + ' · 行车通告'} close={close}>
      <div className="scroll-inner dispatch">
        <h3>
          <Route size={16} />
          {mode.name}
        </h3>
        <p>{mode.desc}</p>
        {[now, next].map((n, i) => {
          const info = n && bulletin(s, n)
          return (
            <section key={i} className={!i && n ? 'now' : ''}>
              {n && <IncidentArt id={n.id} />}
              <small>
                {i ? <Clock3 size={14} /> : <Megaphone size={14} />}
                {i ? '下次预告' : '本轮生效'}
                {n ? ' · 第 ' + n.round + ' 轮' : ''}
              </small>
              <h4>
                {info?.name ??
                  (!i ? '正常运营' : s.settings.interval ? '本局已无后续事件' : '全城事件已关闭')}
              </h4>
              {info && <p>{info.desc}</p>}
              {n?.line && (
                <div className="notice-line">
                  {s.map.lines.find((l) => l.id === n.line)?.stops.join(' · ')}
                </div>
              )}
            </section>
          )
        })}
        {shift && (
          <section>
            <small>
              <BellRing size={14} />第 {shift.round} 轮改道
            </small>
            {shift.closing.map((n, i) => (
              <div className="shift" key={n}>
                <button onClick={() => choose(n)}>{n} 关闭</button>
                <ArrowRight size={15} />
                <button onClick={() => choose(shift.opening[i])}>{shift.opening[i]} 开放</button>
              </div>
            ))}
            <p>
              {shift.closing.length
                ? '提前使用预定关闭的出口，会同时取消对应的新出口。'
                : '预定关闭的出口已被使用，本次不再改道。'}
            </p>
          </section>
        )}
        {!!checkpoints.length && (
          <section>
            <small>
              <TicketCheck size={14} />
              全城验票站 · {checkpoints.length} 处
            </small>
            <p>经过任意一处即可领证。同一次行动可以先验票，再到出口撤离。巡轨署看不到验票结果。</p>
            <div className="ticket-chips">
              {checkpoints.map((n) => (
                <button key={n} onClick={() => choose(n)}>
                  {n}
                </button>
              ))}
            </div>
          </section>
        )}
        <button className="secondary" onClick={routes}>
          <DoorOpen size={16} />
          规划路线 <ChevronRight size={16} />
        </button>
      </div>
    </Dialog>
  )
}
