import { fullMaps } from './full'
import type { BoardMap, Mode } from '../game/types'
export { lineName } from '../game/rail'
export type { Mode }
export const modes: Record<Mode, { name: string; desc: string }> = {
  full: { name: '全网追逃', desc: '全城散布撤离点，救出多数队员。' },
  express: { name: '换乘狂潮', desc: '换乘更省点，枢纽高频刷新机会。' },
  night: { name: '末班改道', desc: '时间紧迫，撤离点会分批更换。' },
  relay: { name: '接力行动', desc: '先前往指定站取得凭证，再前往撤离点。' },
}
export const boards = fullMaps.map((board) => ({ board, mode: 'full' as Mode, id: board.id }))
export function entry(map: BoardMap) {
  return boards.find((e) => e.id === map.id) ?? boards[0]
}
