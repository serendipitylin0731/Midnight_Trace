import type { IncidentId } from '../game/operations'
import type { CardId } from '../game/types'
import { asset } from './assets'

// Four columns by three rows. Use explicit tile numbers, independent of
// draw order and item weighting. Events can have the same key as a card.
export const items: Record<CardId, [number, string]> = {
  boost: [0, '#ffcf50'],
  transfer: [1, '#5cccff'],
  reroll: [2, '#77f69d'],
  jam: [3, '#f68ec3'],
  shield: [4, '#84abff'],
  viaduct: [5, '#5cccff'],
  wild: [6, '#5cccff'],
  express: [7, '#ffcf50'],
  escalator: [8, '#5cccff'],
  mirror: [9, '#77f69d'],
  bottom: [10, '#77f69d'],
  depot: [11, '#55dac1'],
  parcel: [12, '#84abff'],
  bus: [13, '#5cccff'],
  bubble: [14, '#84abff'],
  spark: [15, '#55dac1'],
  blackout: [16, '#f68ec3'],
  friction: [17, '#f68ec3'],
  rebel: [18, '#77f69d'],
  wallet: [19, '#55dac1'],
  search: [20, '#55dac1'],
  anchor: [21, '#ffcf50'],
  relay: [22, '#84abff'],
  switchback: [23, '#5cccff'],
  maps: [24, '#84abff'],
  tune: [25, '#55dac1'],
  shelter: [26, '#f6ae72'],
  snare: [27, '#f6ae72'],
  coil: [28, '#f6ae72'],
  collector: [29, '#55dac1'],
  cloak: [30, '#c392ff'],
  sprint: [31, '#ffcf50'],
  shroud: [32, '#c392ff'],
  counter: [33, '#c392ff'],
  erase: [34, '#c392ff'],
  tailwind: [35, '#ffcf50'],
  allclear: [36, '#84abff'],
  mask: [37, '#c392ff'],
  drift: [38, '#ffcf50'],
  escapeHatch: [39, '#5cccff'],
  hush: [40, '#f6ae72'],
  scope: [41, '#fa9982'],
  flash: [42, '#fa9982'],
  pounce: [43, '#ffcf50'],
  net: [44, '#fa9982'],
  loud: [45, '#fa9982'],
  turbo: [46, '#ffcf50'],
  seize: [47, '#f6ae72'],
  briefing: [48, '#84abff'],
  locker: [49, '#55dac1'],
  trace: [50, '#5cccff'],
  siren: [51, '#ffcf50'],
  decoy: [72, '#55e9e3'],
  ghost: [73, '#b299fc'],
  double: [74, '#57ede4'],
  handoff: [75, '#ff8ab9'],
  scramble: [76, '#bf88fa'],
  listen: [77, '#76c6ff'],
  thermal: [78, '#ff9c64'],
  audit: [79, '#ffd051'],
  silence: [80, '#cb91ff'],
  cache: [81, '#74e4cf'],
}
export const weather: Record<IncidentId, number> = {
  bypass: 52,
  work: 53,
  moving: 54,
  gates: 55,
  first: 56,
  peak: 57,
  fog: 58,
  net: 59,
  gift: 60,
  power: 61,
  wash: 62,
  coin: 63,
  nonstop: 64,
  snack: 65,
  tailwind: 66,
  tandem: 67,
  festival: 68,
  shuttle: 69,
  banner: 70,
  rhythm: 71,
}

export function Illustration({ tile }: { tile: number }) {
  // The flashlight has a soft beam extending 12 source pixels left of its cell.
  const col = (tile % 4) - (tile === 41 || tile === 42 ? 12 / 362 : 0)
  const row = Math.floor((tile % 12) / 4)
  const file = 'gear-' + (1 + Math.floor(tile / 12)) + '.webp'
  return (
    <span
      aria-hidden="true"
      className="painted-icon"
      data-tile={tile}
      style={{
        backgroundImage: 'url(' + asset(file) + ')',
        backgroundPosition: (col * 100) / 3 + '% ' + row * 50 + '%',
      }}
    />
  )
}
export function ItemArt({ id }: { id: CardId }) {
  const [tile, color] = items[id]
  return (
    <div className="card-art" style={{ color }}>
      <Illustration tile={tile} />
    </div>
  )
}
export function IncidentArt({ id }: { id: IncidentId }) {
  return (
    <div className="event-art">
      <Illustration tile={weather[id]} />
    </div>
  )
}
