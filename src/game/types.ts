import type { EchoKind, Intelligence } from './intel'
import type { Operations } from './operations'
import type { Site, Story } from './stories'
export type Side = 'runner' | 'hunter'
export type Outcome = Side | 'draw'
export type LabelDir = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw'
export type Station = [x: number, y: number, label?: LabelDir, transferCost?: number]
export type Service =
  | 'urban'
  | 'regional'
  | 'airport'
  | 'intercity'
  | 'maglev'
  | 'tram'
  | 'walk'
  | 'shuttle'
  | 'orbit'
export interface Line {
  id: string
  title?: string
  color: string
  stops: string[]
  service?: Service
  loop?: boolean
}
export type Mode = 'full' | 'express' | 'night' | 'relay' | 'orbit'
export interface Settings {
  runners: number
  hunters: number
  runnerDie: number
  hunterDie: number
  rounds: number
  radius: number
  chances: number
  refresh: number
  transfer: number
  gates: number
  contacts?: number
  interval?: number
  runnerRoles?: string[]
  hunterRoles?: string[]
  abilities?: Record<string, string> // saved per seat, validated against role
}
export interface DeploymentZone {
  min: number
  max: number
  buffer?: number
  minGap?: number // station count, independent of express fares
}
export interface BoardMap {
  id: string
  name: string
  title: string
  description: string
  stations: Record<string, Station>
  lines: Line[]
  exits: string[] // eligible termini, never mutated during play
  runnerStarts: string[]
  hunterStarts: string[]
  chanceStarts: string[]
  river?: string
  settings: Settings
  mode?: Mode
  recon?: { sightBonus: 0 | 1 | 2; scanCost: 1 | 2; early?: boolean; patrol?: number }
  // Hand-made test boards can specify their own fixed start positions.
  deployment?: DeploymentZone
  // A complete, short network may have only six independent termini.
  compact?: { starts: number; meetings: number; hunters: number; scanStops: number }
}
export type CardId =
  | 'boost'
  | 'transfer'
  | 'reroll'
  | 'jam'
  | 'shield'
  | 'viaduct'
  | 'wild'
  | 'express'
  | 'escalator'
  | 'mirror'
  | 'bottom'
  | 'depot'
  | 'parcel'
  | 'bus'
  | 'bubble'
  | 'spark'
  | 'blackout'
  | 'friction'
  | 'rebel'
  | 'wallet'
  | 'search'
  | 'anchor'
  | 'relay'
  | 'switchback'
  | 'maps'
  | 'tune'
  | 'shelter'
  | 'snare'
  | 'coil'
  | 'collector'
  | 'cloak'
  | 'sprint'
  | 'shroud'
  | 'counter'
  | 'erase'
  | 'tailwind'
  | 'allclear'
  | 'mask'
  | 'drift'
  | 'escapeHatch'
  | 'hush'
  | 'scope'
  | 'flash'
  | 'pounce'
  | 'net'
  | 'loud'
  | 'turbo'
  | 'seize'
  | 'briefing'
  | 'locker'
  | 'trace'
  | 'siren'
  | 'decoy'
  | 'ghost'
  | 'double'
  | 'handoff'
  | 'scramble'
  | 'listen'
  | 'thermal'
  | 'audit'
  | 'silence'
  | 'cache'
export type DeviceId = 'store' | 'snare' | 'coil' | 'mist' | 'tape'
export interface Device {
  kind: DeviceId
  side: Side
  station: string
  through: number
}
export type CardFamily = '装置' | '骰运' | '隐匿' | '探测' | '支援' | '干扰' | '机动' | '补给' | '换线'
export interface Card {
  family: CardFamily
  when?: 'hub' | 'tracked' | 'locked' | 'nearGate' | 'miss'
  effect: Effect
  name: string
  desc: string
  side: Side | 'both'
}
// A parcel can be queued for another player without exposing their inventory.
export interface Parcel {
  bonus?: number
  card?: CardId
  draw?: number
  shield?: boolean
  clean?: boolean
  charge?: number
  savePass?: number
  signal?: number
}
export interface Modifiers {
  pass?: number
  discount?: number
  stride?: number
  connector?: boolean
  direct?: boolean
  radar?: number
  double?: boolean
  cloak?: boolean
  expose?: boolean
  after?:
    | 'junction'
    | 'straight'
    | 'loot'
    | 'reserve'
    | 'distance'
    | 'refund'
    | 'cool'
    | 'relay'
    | 'grace'
    | 'collect'
}
export interface Effect extends Modifiers, Parcel {
  device?: DeviceId
  echo?: EchoKind
  scanFilter?: 'heat' | 'audit'
  noise?: number
  listen?: boolean
  chargeIntel?: number
  points?: number
  dice?: 'best' | 'flip' | 'max' | 'two' | 'three'
  gift?: Parcel
  team?: Parcel
  jam?: number
  delay?: number
  fatigue?: number
  payment?: 'discard' | 'shield'
  rollChance?: [Effect, Effect]
}
export interface PreviousMove {
  from?: string
  reversed?: boolean
  stops: number
  changed: boolean
  played: boolean
  found: boolean
  die: number
  scanned: boolean
  locked: boolean
}
export interface Player {
  id: string
  name: string
  role: string
  ability: string
  ticket: boolean
  visits: string[]
  filter?: 'heat' | 'audit'
  ready: number
  partner: string
  /** Resolved once at deployment. Older games with no flag have no active bond. */
  bondUnlocked?: boolean
  previous: PreviousMove | null
  savedPass: number
  // Action points paid while waiting. Expire as soon as this unit leaves
  // its current platform, even if it continues along the same line.
  prepaid?: number
  signal: number
  rallied: boolean
  side: Side
  station: string
  line: string | null
  hand: CardId[]
  captured: boolean
  escaped: boolean
  retiredAt: number
  bonus: number
  hidden: boolean
  revealed: boolean
  shield: boolean
  // Final scorecard. Opponents cannot inspect counters during play.
  stats: {
    stops: number
    changes: number
    cards: number
    finds: number
    probes: number
    locks: number
    catches: number
    skills: number
  }
}
export interface Sighting {
  station: string
  round: number
  line: string | null
  origin?: true
}
export interface GameLog {
  eventId?: string
  round: number
  text: string
  audience: Side | 'both'
  type: 'move' | 'card' | 'chance' | 'system' | 'capture' | 'roll' | 'escape' | 'skill' | 'incident'
  side?: Side
}
export interface Leg {
  line: string
  from: string
  to: string
  steps: number
  transfer: number
  ride: number
}
export interface Move {
  deposit?: number
  via?: string // optional intermediate stop requested by this seat
  to: string
  line: string | null
  path: string[] // excludes origin, includes every intermediate station
  legs: Leg[]
  transfer: number
  cost: number
}
export interface GameState {
  map: BoardMap
  ops: Operations
  settings: Settings
  seed: number
  /** Independent referee stream for passive sweeps. Omitted from seat views. */
  patrolSeed?: number
  round: number
  players: Player[]
  turn: number
  phase: 'roll' | 'move' | 'choice' | 'end'
  pending: Story | null
  sites: Record<string, Site>
  die: number
  points: number
  usedCard: CardId | null
  /** All uses this turn, in order. Older saves only have the last card. */
  playedCards?: CardId[]
  cast: boolean
  mods: Modifiers
  triggers: string[]
  afters: NonNullable<Modifiers['after']>[]
  lost: number
  meetings: string[]
  gap: number
  intel: Intelligence
  devices: Device[]
  chances: string[]
  exits: string[]
  initialExits: string[]
  claimed: Record<Side, string[]>
  logs: GameLog[]
  sightings: Record<string, Sighting>
  winner: Outcome | null
  reason: string
}
