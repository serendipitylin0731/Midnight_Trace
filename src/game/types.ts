export type Side = 'runner' | 'hunter'
export type Vision = 'probe' | 'open' | 'pulse' | 'fog'
export type LabelDir = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw'
export type Station = [x: number, y: number, label?: LabelDir, transferCost?: number]
export interface Line {
  id: string // 线路数字，例如 '2'
  color: string
  stops: string[] // 站名唯一标识
  loop?: boolean // 环线请勿重复首尾站
}
export interface Settings {
  runners: number
  hunters: number
  runnerDie: number // 1..N
  hunterDie: number
  rounds: number
  vision: Vision
  pulse: number // 每几轮向追方定位逃方
  radius: number // 近距视野
  chances: number // 机会站数量
  refresh: number // 每几轮补充
  transfer: number // 换乘费用修正 -1/0/1
  runnerRoles?: string[]
  hunterRoles?: string[]
}
export interface BoardMap {
  id: string
  name: string // 城市名
  title: string // 四字副标题
  description: string
  stations: Record<string, Station>
  lines: Line[]
  exits: string[]
  runnerStarts: string[] // 中心，至少2个，按顺序使用
  hunterStarts: string[] // 外围，至少5个，按顺序使用
  chanceStarts: string[] // 开局按顺序挑选的机会站
  river?: string // SVG d 路径中心线
  settings: Settings
}
export type CardId = 'boost' | 'cloak' | 'scan' | 'transfer' | 'reroll' | 'jam' | 'shield' | 'sprint'
export interface Card {
  name: string
  desc: string
  side: Side | 'both'
}
export interface Player {
  id: string
  name: string // 逃跑者 / 追踪者 01 ...
  role: string
  side: Side
  station: string
  line: string | null
  hand: CardId[]
  captured: boolean
  bonus: number
  hidden: boolean
  revealed: boolean
  shield: boolean
}
export interface Sighting {
  station: string
  round: number
  line: string | null
}
export interface ProbeClue {
  round: number
  hunterId: string
  runnerId: string
  from: string
  direction: string
  band: string | null // 隐身时没有距离档
  station: string | null // 仅在本次探测精确命中时填写
}
export interface GameLog {
  round: number
  text: string
  audience: Side | 'both'
  type: 'move' | 'card' | 'chance' | 'system' | 'capture' | 'roll'
  side?: Side
}
export interface Move {
  to: string
  line: string | null
  path: string[] // excludes origin
  transfer: number
  cost: number // total
}
export interface GameState {
  map: BoardMap
  settings: Settings
  seed: number
  round: number // from 1
  players: Player[]
  turn: number // index
  phase: 'roll' | 'move' | 'end'
  die: number // 骰面
  points: number // 含加减成
  usedCard: CardId | null
  probed: boolean
  clues: ProbeClue[]
  chances: string[]
  claimed: Record<Side, string[]> // 同一批机会站由两队独立领取，避免标记消失泄露对手位置
  logs: GameLog[] // chronological
  sightings: Record<string, Sighting> // 最近被敌方观测记录，按 player.id
  winner: Side | null
  reason: string
}
