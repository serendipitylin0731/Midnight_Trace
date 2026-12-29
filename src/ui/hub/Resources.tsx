import { asset } from '../assets'
import { currencies } from './store'
import { useTicketTime } from './ticketTime'
import { branches, materialById, stockEntries, tierNames, type Material } from './materials'
import {
  BookOpenText,
  Cpu,
  Layers3,
  Zap,
  Route,
  Radio,
  Boxes,
  ShieldPlus,
  Anvil,
  BatteryCharging,
  Aperture,
  CircuitBoard,
  Layers,
} from 'lucide-react'
import type { Supplies } from './heroes'
export function Coin() {
  return (
    <img
      className="resource-icon journey-coin"
      title={currencies.coins}
      draggable={false}
      src={asset('coin.svg')}
      alt=""
      width={22}
      height={22}
    />
  )
}
const glyphs = {
  speed: Zap,
  routes: Route,
  intel: Radio,
  supply: Boxes,
  support: ShieldPlus,
  metal: Anvil,
  power: BatteryCharging,
  optic: Aperture,
  logic: CircuitBoard,
  fiber: Layers,
}
export function MaterialIcon({ id }: { id: Material }) {
  const m = materialById[id]
  const Icon = glyphs[m.type]
  return (
    <span className="material-pict" data-tier={m.tier} style={{ color: branches[m.type].color }} aria-hidden>
      <Icon />
      <i>{tierNames[m.tier - 1]}</i>
    </span>
  )
}
export function TicketIcon({ large = false }: { large?: boolean }) {
  const time = useTicketTime()
  const label = currencies.tickets + ' · ' + time
  return (
    <svg
      className="resource-icon midnight-ticket"
      viewBox={large ? '4 34 192 132' : '0 0 200 200'}
      role="img"
      aria-label={label}
      focusable="false"
    >
      <title>{label}</title>
      <g transform={large ? 'rotate(-5 100 100)' : 'rotate(-24 100 100)'}>
        <image href={asset('midnight-ticket.svg')} width="200" height="200" />
        <text
          x="81"
          y="113"
          fill="#edffff"
          fontFamily="monospace"
          fontSize="33"
          fontWeight="900"
          textAnchor="middle"
          textLength="95"
          lengthAdjust="spacingAndGlyphs"
        >
          {time}
        </text>
      </g>
    </svg>
  )
}
export function Loot({
  value,
  labels = false,
}: {
  value: Partial<Supplies> & { copies?: number }
  labels?: boolean
}) {
  return (
    <span className="resource-row">
      {!!value.copies && (
        <span title="同名特员卡">
          <Layers3 />
          {labels && '同名卡 '}×{value.copies}
        </span>
      )}
      {!!value.tickets && (
        <span title={currencies.tickets}>
          <TicketIcon />
          {labels && currencies.tickets + ' '}×{value.tickets}
        </span>
      )}
      {!!value.coins && (
        <span title={currencies.coins}>
          <Coin />
          {labels && currencies.coins + ' '}×{value.coins}
        </span>
      )}
      {!!value.manuals && (
        <span title="训练手册">
          <BookOpenText className="book-symbol" />
          {labels && '手册 '}×{value.manuals}
        </span>
      )}
      {!!value.chips && (
        <span title="进阶芯片">
          <Cpu className="chip-symbol" />
          {labels && '芯片 '}×{value.chips}
        </span>
      )}
      {stockEntries(value.stock ?? {}).map(([id, n]) => (
        <span title={materialById[id].name} key={id}>
          <MaterialIcon id={id} />
          {labels && materialById[id].name + ' '}×{n}
        </span>
      ))}
    </span>
  )
}
