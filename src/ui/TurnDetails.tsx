import { ArrowRight, ChevronRight, Dices, Route, Sparkles } from 'lucide-react'
import type { GameState } from '../game/types'
import { cards } from '../game/cards'
import { actionFacts } from './actionFacts'
import { Dialog, ItemArt } from './shared'
import { IncidentArt } from './Illustrations'
import './turnDetails.css'

export function TurnDetails({ s, id, close }: { s: GameState; id: string; close: () => void }) {
  const facts = actionFacts(s, id)
  if (!facts) return null
  const { die, points, notice, card, skill, triggers, travel, status, after } = facts
  return (
    <Dialog title={facts.role + ' · 本次行动'} close={close}>
      <div className="scroll-inner turn-breakdown">
        <div className="ticket-value">
          <div>
            <Dices size={17} /> 当前骰面 <b>{die}</b>
          </div>
          <ArrowRight size={16} />
          <div>
            可用行动点 <b>{points}</b>
          </div>
        </div>
        {triggers.length > 0 && (
          <p className="ticket-triggers">
            <Sparkles size={14} />
            {triggers.join(' · ')}
          </p>
        )}
        <section>
          <h4>
            <Route size={16} /> 乘车与换乘
          </h4>
          <ul>
            {travel.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </section>
        {status.length > 0 && (
          <section>
            <h4>当前状态</h4>
            <ul>
              {status.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </section>
        )}
        {after.length > 0 && (
          <section>
            <h4>到站时结算</h4>
            <ul>
              {after.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          </section>
        )}
        {skill && (
          <div className="ticket-fact">
            <Sparkles className="ticket-cast" size={21} />
            <div>
              <b>{skill.name} · 已发动</b>
              <p>{skill.desc}</p>
            </div>
          </div>
        )}
        {card && (
          <div className="ticket-fact">
            <ItemArt id={card} />
            <div>
              <b>{cards[card].name} · 已使用</b>
              <p>{cards[card].desc}</p>
            </div>
          </div>
        )}
        {notice && (
          <div className="ticket-fact">
            <IncidentArt id={notice.id} />
            <div>
              <b>本轮 · {notice.name}</b>
              <p>{notice.desc}</p>
            </div>
          </div>
        )}
        <p className="ticket-note">
          骰面已计入重掷等调整。行动点还受上次行动、技能、道具和全城事件影响，范围为 1–12 点。
        </p>
      </div>
      <div className="dialog-foot">
        <button className="primary" onClick={close}>
          继续选路 <ChevronRight size={15} />
        </button>
      </div>
    </Dialog>
  )
}
