import { maps } from './index'
import { fullMaps } from './full'
import { variantMap, variants } from './variants'
import type { BoardMap } from '../game/types'
export const modes = { full: { name: '全网大棋盘', desc: '逐站行进，跨区追逃。' }, ...variants }
export type Mode = keyof typeof modes
export const catalog = maps.map((city, i) => ({
  full: fullMaps[i],
  standard: city,
  express: variantMap(city, 'express'),
  detour: variantMap(city, 'detour'),
}))
export const boards = catalog.flatMap((group) =>
  Object.entries(group).map(([key, board]) => ({
    board,
    mode: key as Mode,
    id: board.id + '-' + key,
  })),
)
export function entry(map: BoardMap) {
  return boards.find((e) => e.board === map) ?? boards[0]
}
export function lineName(id: string) {
  if (/^\d+[AB]?$/.test(id))
    return id.replace(/(\d+)([AB])$/, '$1 号线 $2 支') + (id.match(/[AB]$/) ? '' : ' 号线')
  return (
    (
      {
        首机: '首都机场线',
        大兴: '大兴机场线',
        机场: '市域机场线',
        佛2: '佛山 2 号线',
        '14支': '14 号线支线',
      } as Record<string, string>
    )[id] ?? id + '线'
  )
}
