import { asset } from './assets'
import {
  ArrowRightLeft,
  EyeOff,
  Radar,
  RotateCw,
  RadioTower,
  ShieldCheck,
  Zap,
  ChevronsRight,
  LogOut,
  X,
  type LucideIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { lineName } from '../maps/catalog'
import { roleIds, roles } from '../game/roles'
import { cards } from '../game/cards'
import type { CardId, GameState, Side, Vision, Player, GameLog } from '../game/types'

export const teamName = { runner: '逃跑者', hunter: '追踪者' }
export const teamColor = { runner: '#37f3c2', hunter: '#ff596a' }
export const visionName: Record<Vision, string> = {
  probe: '轮流探测',
  open: '全图可见',
  pulse: '周期定位',
  fog: '双向迷雾',
}
export type Mode = Side | 'local'
export const pad = (n: number) => String(n).padStart(2, '0')
export function portrait(id: string) {
  const side = roles[id].side,
    i = roleIds(side).indexOf(id)
  return i === 0
    ? { url: asset('agents.png'), width: 2, x: side === 'runner' ? 0 : 1, y: 0 }
    : { url: asset('crew.png'), width: 4, x: i - 1, y: side === 'runner' ? 0 : 1 }
}
export function Face({ id, className = '' }: { id: string; className?: string }) {
  const { url, x, y, width } = portrait(id)
  return (
    <span
      className={'face ' + className}
      role="img"
      aria-label={roles[id].name}
      style={{
        backgroundImage: 'url(' + url + ')',
        backgroundSize: width * 100 + '% auto',
        backgroundPosition: (x * 100) / (width - 1) + '% ' + y * 100 + '%',
      }}
    />
  )
}
export function Lines({ state, name, active }: { state: GameState; name: string; active?: string | null }) {
  return (
    <span className="badges">
      {state.map.lines
        .filter((l) => l.stops.includes(name))
        .map((l) => (
          <span
            className="lineNo"
            key={l.id}
            title={lineName(l.id)}
            style={{ background: l.color, opacity: !active || l.id === active ? 1 : 0.45 }}
          >
            {l.id}
          </span>
        ))}
    </span>
  )
}
export const items: Record<CardId, [LucideIcon, string]> = {
  transfer: [ArrowRightLeft, '#5cccff'],
  cloak: [EyeOff, '#c392ff'],
  scan: [Radar, '#ff9182'],
  jam: [RadioTower, '#fa82b8'],
  boost: [Zap, '#ffce55'],
  reroll: [RotateCw, '#5be8b7'],
  shield: [ShieldCheck, '#77aaff'],
  sprint: [ChevronsRight, '#ff9a61'],
}
export function ItemArt({ id }: { id: CardId }) {
  const [Icon, color] = items[id]
  return (
    <div className="card-art" style={{ color }}>
      <svg className="art-ring" viewBox="0 0 80 64" aria-hidden="true">
        <circle
          cx="40"
          cy="32"
          r="27"
          fill="none"
          stroke="currentColor"
          strokeWidth=".65"
          strokeDasharray="3 3"
        />
        <path d="M10 34H2m68 0h8M40 3V0m0 64v-3M12 14h16M5 44h17M54 19h22M56 46h13" stroke="currentColor" />
      </svg>
      <Icon size={33} strokeWidth={2.4} aria-label={cards[id].name} />
    </div>
  )
}
export function ExitIcon({ size = 16 }: { size?: number }) {
  return (
    <span className="exit-icon" style={{ width: size, height: size }}>
      <LogOut size={size * 0.74} strokeWidth={3} />
    </span>
  )
}
export function Dialog({
  title,
  children,
  close,
  wide = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  wide?: boolean
}) {
  return (
    <div
      className="veil"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section
        className={'dialog' + (wide ? ' wide' : '')}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="dialog-head">
          <h2>{title}</h2>
          <button aria-label="关闭" className="icon-btn" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {children}
      </section>
    </div>
  )
}
export function LogList({ entries, state }: { entries: GameLog[]; state: GameState }) {
  function formatLog(text: string) {
    for (const p of state.players) text = text.replace(p.name, roles[p.role].name)
    return text
  }
  return (
    <div className="events">
      {[...entries].reverse().map((l, i) => (
        <div key={entries.length - i} className={'event ' + (l.side || 'system')}>
          <span className="round-tag">R{pad(l.round)}</span>
          <span className="bullet" />
          <span>{formatLog(l.text)}</span>
        </div>
      ))}
    </div>
  )
}
export function UnitName({ player }: { player: Player }) {
  return <span style={{ color: teamColor[player.side] }}>{roles[player.role].name}</span>
}
