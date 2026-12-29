import atlas from './atlas.json'
import type { BoardMap, Mode } from '../game/types'
import { boards, modes, scaleOf } from './catalog'

// Anchor each label directly to its pin. Small local offsets account for the
// close pairs in the deltas without moving the geographic anchor itself.
const offsets = {
  left: [-168, 0],
  right: [168, 0],
  up: [0, -100],
  down: [0, 100],
} as const
type Dock = keyof typeof offsets
type Placement = readonly [key: string, label: Dock]
type Sector = {
  id: string
  title: string
  story: string
  zoom: number
  side: 'left' | 'right'
  rise?: number
  pins: Placement[]
}
const sectors: Sector[] = [
  {
    id: 'north',
    title: '燕云战区',
    story: '双环线绕过雪夜的街巷，末班车悄然改道。',
    zoom: 13.2,
    side: 'left',
    pins: [
      ['beijing', 'left'],
      ['tianjin', 'left'],
      ['shijiazhuang', 'right'],
    ],
  },
  {
    id: 'coast',
    title: '海岱战区',
    story: '从海湾到江岸，连续换乘甩开身后的追兵。',
    zoom: 6,
    side: 'right',
    rise: -15,
    pins: [
      ['nanjing', 'right'],
      ['xuzhou', 'left'],
      ['qingdao', 'right'],
    ],
  },
  {
    id: 'east',
    title: '东海战区',
    story: '快线越过江南水网，在湖岸与海港之间交错。',
    zoom: 13.35,
    side: 'right',
    pins: [
      ['shanghai', 'right'],
      ['suzhou', 'down'],
      ['wuxi', 'left'],
      ['hangzhou', 'left'],
      ['ningbo', 'right'],
    ],
  },
  {
    id: 'south',
    title: '岭南战区',
    story: '湾区灯火渐亮，最后一班车即将发出。',
    zoom: 5,
    side: 'left',
    pins: [
      ['guangzhou', 'up'],
      ['shenzhen', 'down'],
      ['nanning', 'right'],
    ],
  },
  {
    id: 'river',
    title: '江汉战区',
    story: '大江穿城而过，抢在对手之前守住江岸。',
    zoom: 7.1,
    side: 'right',
    rise: 30,
    pins: [
      ['wuhan', 'right'],
      ['changsha', 'left'],
      ['nanchang', 'right'],
    ],
  },
  {
    id: 'west',
    title: '巴蜀战区',
    story: '双城入夜，借环线快车穿过层叠山城。',
    zoom: 12.8,
    side: 'left',
    pins: [
      ['chengdu', 'up'],
      ['chongqing', 'down'],
    ],
  },
  {
    id: 'core',
    title: '关河战区',
    story: '古城与枢纽之间，换线时机决定去向。',
    zoom: 8,
    side: 'left',
    pins: [
      ['xian', 'down'],
      ['zhengzhou', 'up'],
    ],
  },
]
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

export const nation = { w: 1050, h: 740 }
export const detail = { w: 960, h: 760 }

export const markers = boards.map(({ board, id, mode }) => {
  const key = id.split('-')[0]
  const [x, y] = (atlas.pins as Record<string, number[]>)[key]
  return { board, id, key, x, y, color: hue[mode] }
})
export const markerFor = (map: BoardMap) => markers.find((m) => m.id === map.id)!

// Scale the same projection around a sector's bounding box, with no
// stretching or city-by-city nudging. The national pin is the zoom center.
export const zones = sectors.map(({ pins, zoom, side, rise = 0, ...info }, index) => {
  const group = pins.map(([key]) => markers.find((m) => m.key === key)!)
  const midpoint = (values: number[]) => (Math.min(...values) + Math.max(...values)) / 2
  const x = midpoint(group.map((m) => m.x))
  const y = midpoint(group.map((m) => m.y))
  const maps = group.map((m, i) => {
    const [dx, dy] = offsets[pins[i][1]]
    const px = detail.w / 2 + (m.x - x) * zoom
    const py = detail.h / 2 + (m.y - y) * zoom
    return { ...m, px, py, u: px + dx, v: py + dy }
  })
  return { ...info, number: index + 1, x, y, zoom, u: x + (side === 'left' ? -119 : 119), v: y + rise, maps }
})
export type Zone = (typeof zones)[number]
export const zoneFor = (id: string) => zones.find((zone) => zone.maps.some((m) => m.id === id))!
