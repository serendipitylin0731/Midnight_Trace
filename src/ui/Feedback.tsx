import { ItemArt } from './Illustrations'
import { Sparkles, ScanLine, Gift, Radio, LogOut, Crosshair } from 'lucide-react'
import type { Alert } from './alerts'
import './feedback.css'

export function Announcement({ info }: { info: Alert }) {
  const Icon = {
    probe: ScanLine,
    chance: Gift,
    capture: Crosshair,
    escape: LogOut,
    incident: Radio,
    skill: Sparkles,
    card: Gift,
  }[info.kind]
  return (
    <div className={'announcement ' + info.kind} role="status">
      {info.card ? <ItemArt id={info.card} /> : <Icon size={18} strokeWidth={2.4} />}
      <span>{info.text}</span>
    </div>
  )
}
export function DieThrow({ die, max }: { die: number; max: number }) {
  // Side faces are decorative. Only the authoritative rolled value is shown
  // on the face toward the player, including with custom seven/eight-sided dice.
  return (
    <div className={'toss' + (die ? ' settled' : '')} aria-hidden="true">
      <div className="roll-light" />
      <div className="die-pod">
        <div className="die-cube">
          <b>{die || '?'}</b>
          {[1, 2, 3, 4, 5].map((i) => (
            <b key={i}>{((i - 1) % max) + 1}</b>
          ))}
        </div>
      </div>
      <div className="die-shadow" />
    </div>
  )
}
