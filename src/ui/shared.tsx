import { registerDialog } from './dialogs'
import { useLayoutEffect, useRef } from 'react'
import { asset } from './assets'
import {
  Zap,
  ArrowRightLeft,
  RotateCw,
  RadioTower,
  ShieldCheck,
  CableCar,
  Tickets,
  TrainFront,
  Footprints,
  FlipHorizontal2,
  Dices,
  PackageOpen,
  Send,
  BusFront,
  LifeBuoy,
  BatteryCharging,
  WifiOff,
  OctagonMinus,
  Gauge,
  Hourglass,
  MapPinned,
  Coffee,
  Handshake,
  Repeat2,
  Waypoints,
  Wrench,
  Tent,
  StickyNote,
  Orbit,
  ShoppingBag,
  EyeOff,
  ChevronsRight,
  Moon,
  ScanFace,
  DoorOpen,
  Wind,
  Umbrella,
  CloudFog,
  Bike,
  UnfoldHorizontal,
  VolumeX,
  Telescope,
  Flashlight,
  Crosshair,
  Network,
  AudioLines,
  Rocket,
  Fence,
  ClipboardCheck,
  LockKeyhole,
  ScanSearch,
  Siren,
  LogOut,
  X,
  type LucideIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { lineName } from '../maps/catalog'
import { roleIds, roles } from '../game/roles'
import { cards } from '../game/cards'
import type { CardId, GameState, Side, Player, GameLog } from '../game/types'

export const teamName = { runner: '逃跑者', hunter: '追踪者' }
export const teamColor = { runner: '#37f3c2', hunter: '#ff596a' }
export type Mode = Side | 'local'
export const pad = (n: number) => String(n).padStart(2, '0')
export function portrait(id: string) {
  const side = roles[id].side,
    i = roleIds(side).indexOf(id)
  return i === 0
    ? { url: asset('agents.webp'), width: 2, x: side === 'runner' ? 0 : 1, y: 0 }
    : {
        url: asset(i <= 4 ? 'crew.webp' : 'squad-' + Math.floor((i - 1) / 4) + '.webp'),
        width: 4,
        x: (i - 1) % 4,
        y: side === 'runner' ? 0 : 1,
      }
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
            title={lineName(l.id, state.map)}
            style={{ background: l.color, opacity: !active || l.id === active ? 1 : 0.45 }}
          >
            {l.id}
          </span>
        ))}
    </span>
  )
}
export const items: Record<CardId, [LucideIcon, string]> = {
  boost: [Zap, '#ffcf50'],
  transfer: [ArrowRightLeft, '#5cccff'],
  reroll: [RotateCw, '#77f69d'],
  jam: [RadioTower, '#f68ec3'],
  shield: [ShieldCheck, '#84abff'],
  viaduct: [CableCar, '#5cccff'],
  wild: [Tickets, '#5cccff'],
  express: [TrainFront, '#ffcf50'],
  escalator: [Footprints, '#5cccff'],
  mirror: [FlipHorizontal2, '#77f69d'],
  bottom: [Dices, '#77f69d'],
  depot: [PackageOpen, '#55dac1'],
  parcel: [Send, '#84abff'],
  bus: [BusFront, '#5cccff'],
  bubble: [LifeBuoy, '#84abff'],
  spark: [BatteryCharging, '#55dac1'],
  blackout: [WifiOff, '#f68ec3'],
  friction: [OctagonMinus, '#f68ec3'],
  rebel: [Gauge, '#77f69d'],
  wallet: [Hourglass, '#55dac1'],
  search: [MapPinned, '#55dac1'],
  anchor: [Coffee, '#ffcf50'],
  relay: [Handshake, '#84abff'],
  switchback: [Repeat2, '#5cccff'],
  maps: [Waypoints, '#84abff'],
  tune: [Wrench, '#55dac1'],
  shelter: [Tent, '#f6ae72'],
  snare: [StickyNote, '#f6ae72'],
  coil: [Orbit, '#f6ae72'],
  collector: [ShoppingBag, '#55dac1'],
  cloak: [EyeOff, '#c392ff'],
  sprint: [ChevronsRight, '#ffcf50'],
  shroud: [Moon, '#c392ff'],
  counter: [ScanFace, '#c392ff'],
  erase: [DoorOpen, '#c392ff'],
  tailwind: [Wind, '#ffcf50'],
  allclear: [Umbrella, '#84abff'],
  mask: [CloudFog, '#c392ff'],
  drift: [Bike, '#ffcf50'],
  escapeHatch: [UnfoldHorizontal, '#5cccff'],
  hush: [VolumeX, '#f6ae72'],
  scope: [Telescope, '#fa9982'],
  flash: [Flashlight, '#fa9982'],
  pounce: [Crosshair, '#ffcf50'],
  net: [Network, '#fa9982'],
  loud: [AudioLines, '#fa9982'],
  turbo: [Rocket, '#ffcf50'],
  seize: [Fence, '#f6ae72'],
  briefing: [ClipboardCheck, '#84abff'],
  locker: [LockKeyhole, '#55dac1'],
  trace: [ScanSearch, '#5cccff'],
  siren: [Siren, '#ffcf50'],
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
  actions,
  children,
  close,
  wide = false,
}: {
  title: string
  actions?: ReactNode
  children: ReactNode
  close: () => void
  wide?: boolean
}) {
  const root = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const dialog = root.current!
    const previous = document.activeElement
    const unregister = registerDialog()
    dialog.focus({ preventScroll: true })
    return () => {
      unregister()
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true })
    }
  }, [])
  return (
    <div
      className="veil"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section
        className={'dialog' + (wide ? ' wide' : '')}
        ref={root}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            close()
            return
          }
          if (e.key !== 'Tab') return
          const buttons = Array.from(
            e.currentTarget.querySelectorAll<HTMLElement>(
              'button:not(:disabled),input:not(:disabled),select:not(:disabled),a[href],summary,[tabindex="0"]',
            ),
          ).filter((b) => b.getClientRects().length > 0)
          const first = buttons.at(0),
            last = buttons.at(-1)
          if (!first || !last) return
          if (
            e.shiftKey &&
            (document.activeElement === first || document.activeElement === e.currentTarget)
          ) {
            e.preventDefault()
            last.focus()
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault()
            first.focus()
          }
        }}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="dialog-head">
          <h2>{title}</h2>
          {actions}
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
