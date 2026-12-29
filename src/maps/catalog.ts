import { fullMaps } from './full'
import type { BoardMap, Mode } from '../game/types'
export { lineName } from '../game/rail'
export type { Mode }
export const modes: Record<Mode, { name: string; desc: string }> = {
  full: { name: '全网追逃', desc: '每人各自完成联络，再到不同的线路末端撤离。出口用后关闭。' },
  express: {
    name: '换乘狂潮',
    desc: '每次换乘少付 1 点，低至免费。一次行程换线两次，主动技能冷却缩短 1 轮。',
  },
  night: { name: '末班改道', desc: '第 4 轮起，每 3 轮轮换部分出口，提前预告。用过的出口不会再开。' },
  relay: {
    name: '接力验票',
    desc: '夜渡盟还要途经验票站领证。验票和联络可以任意先后完成，验票能给队友换乘优惠。',
  },
  orbit: {
    name: '环线快车',
    desc: '本城的真实环线享受票价优惠，每连续乘坐 1 至 3 站只花 1 点，换入照常付费。',
  },
}
export const modeIds = Object.keys(modes) as Mode[]
export const boards = fullMaps.map((board) => ({ board, mode: board.mode!, id: board.id }))
export function entry(map: BoardMap) {
  return boards.find((e) => e.id === map.id) ?? boards[0]
}
export function cityBoard(city: string) {
  const match = boards.find(
    (e) => e.board.name === city || e.board.title === city || e.id === city || e.id.split('-')[0] === city,
  )
  if (!match) throw new RangeError('未知城市 ' + city)
  return match.board
}
export function scaleOf(map: BoardMap) {
  return map.compact ? '小型' : Object.keys(map.stations).length >= 300 ? '大型' : '中型'
}
