import { ArrowUpRight, Milestone, MapPin, ShoppingBag } from 'lucide-react'
import { Dialog, ItemArt } from './shared'
import { roles } from '../game/roles'
import type { GameState } from '../game/types'
export function Encounter({
  s,
  onChoose,
  close,
}: {
  s: GameState
  onChoose: (index: number) => void
  close: () => void
}) {
  const story = s.pending
  if (!story) return null
  const p = s.players[s.turn],
    market = story.id === 'market'
  return (
    <Dialog title={market ? '交换站' : '岔路站'} close={close}>
      <section className="scroll-inner station-story">
        <div className={'scene-banner' + (market ? ' market' : '')}>
          {market ? <ShoppingBag size={128} /> : <Milestone size={128} />}
          <small>
            <MapPin size={14} />
            {p.station} · {roles[p.role].name}
          </small>
          <h2>{story.name}</h2>
          <p>{story.scene}</p>
        </div>
        {story.options.map((o, i) => (
          <button key={i} className="story-choice" onClick={() => onChoose(i)}>
            {market && o.effect.card ? (
              <ItemArt id={o.effect.card} />
            ) : (
              <span>{String.fromCharCode(65 + i)}</span>
            )}
            <div>
              <b>{o.label}</b>
              <p>{o.desc}</p>
            </div>
            <ArrowUpRight size={17} />
          </button>
        ))}
        <button className="link-btn" onClick={close}>
          先看地图，再做决定
        </button>
      </section>
    </Dialog>
  )
}
