import atlas from './atlas.json'
import type { BoardMap, Mode } from '../game/types'
import { boards, modes, scaleOf } from './catalog'

// Labels can move to free up the delta. The geographic dot always stays
// projected at the city's center. Intermediate points keep leaders distinct.
type Guide = [labelX: number, labelY: number, ...bends: [number, number][]]
const guides: Record<string, Guide> = {
  beijing: [601, 117, [681, 190]],
  shijiazhuang: [493, 184, [605, 273]],
  zhengzhou: [411, 252, [554, 318]],
  xian: [314, 328, [461, 357]],
  chengdu: [292, 410, [420, 435]],
  chongqing: [362, 493, [466, 496]],
  wuhan: [499, 370, [588, 385]],
  changsha: [493, 566, [605, 547]],
  nanning: [429, 645],
  guangzhou: [590, 697, [641, 668]],
  shenzhen: [752, 697, [721, 661]],
  nanchang: [743, 560],
  tianjin: [1036, 94, [859, 184]],
  qingdao: [1072, 159, [877, 247]],
  xuzhou: [1087, 225, [883, 307]],
  nanjing: [1095, 291, [883, 353]],
  wuxi: [1095, 357, [895, 396]],
  shanghai: [1095, 423, [914, 433]],
  suzhou: [1095, 489, [905, 474]],
  ningbo: [1095, 555, [901, 527]],
  hangzhou: [1095, 621, [806, 525], [947, 621]],
}
export const hue: Record<Mode, string> = {
  full: '#70e6fd',
  orbit: '#6bf5c8',
  night: '#c09aff',
  relay: '#ffab87',
  express: '#ffdc72',
}
export function mapTags(map: BoardMap) {
  const info = [scaleOf(map), modes[map.mode!].name]
  const services = map.lines.map((l) => l.service)
  const trait = services.includes('maglev')
    ? '磁浮快线'
    : services.includes('intercity')
      ? '城际联通'
      : map.lines.some((l) => l.loop)
        ? '环线换乘'
        : services.includes('airport')
          ? '机场快线'
          : map.compact
            ? '紧凑路网'
            : '市域延伸'
  return [...info, trait]
}
export const markers = boards.map(({ board, id, mode }) => {
  const key = id.split('-')[0]
  const [x, y] = (atlas.pins as Record<string, number[]>)[key]
  const [u, v, ...bends] = guides[key]
  return {
    board,
    id,
    x,
    y,
    u,
    v,
    color: hue[mode],
    d: 'M' + x + ' ' + y + bends.map(([i, j]) => 'L' + i + ' ' + j).join('') + 'L' + u + ' ' + v,
  }
})
export const markerFor = (map: BoardMap) => markers.find((m) => m.id === map.id)!
