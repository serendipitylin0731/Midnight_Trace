import { asset } from '../assets'
import { currencies } from './store'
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
      className="journey-coin token-icon"
      title={currencies.coins}
      draggable={false}
      src={asset('token.svg')}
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
export function PassIcon() {
  return (
    <img
      className="journey-coin pass-symbol"
      draggable={false}
      src={asset('coin.svg')}
      alt=""
      title={currencies.tickets}
      width={22}
      height={22}
    />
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
          <PassIcon />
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
