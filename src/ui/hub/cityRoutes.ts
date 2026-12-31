// Station coordinates are measured from the railway wall at 480 x 270.
// The city and sky face the viewer, so their horizontal axis is reversed.
export const stationRail: [number, number, number, number] = [182, 145, 119, 69]
export const portalDepth = 9
export const deckHeight = 40
export const quayWidth = 87
export const horizonY = stationRail[1]
export const shoreY = horizonY + 5
export const centerX = 480 - stationRail[0]
export const landmarkX = 235
export const pearlX = 253
export type Light =
  | 'dusk'
  | 'blue'
  | 'jade'
  | 'gold'
  | 'mist'
  | 'noon'
  | 'violet'
  | 'rose'
  | 'morning'
  | 'midnight'
export interface CityRoute {
  period?: TimeOfDay
  weather?: Weather
  rail: typeof stationRail
  band: string
  day: boolean
  light: Light
  seed: number
  sky: [number, number, number, number]
  river?: [number, number, number, number]
  sun?: [number, number]
}
const city = (seed: number, band: string, light: Light, sun?: [number, number]): CityRoute => ({
  rail: stationRail,
  band,
  light,
  seed,
  day: ['jade', 'mist', 'noon'].includes(light),
  sun,
  sky: seed % 2 ? [263, 73 - seed, 2, 14 + (seed % 5) * 6] : [12, 42 + seed, 264, 20 + (seed % 7) * 7],
  river: [0, 202, shoreY + 3, 31],
})
export const routes: Record<string, CityRoute> = {
  shanghai: city(1, '#f13553', 'dusk', [82, 99]),
  guangzhou: city(2, '#fa4264', 'rose', [77, 116]),
  beijing: city(3, '#668dca', 'blue'),
  shenzhen: city(4, '#1ddac9', 'jade', [70, 99]),
  chengdu: city(5, '#f55133', 'rose', [175, 95]),
  chongqing: city(6, '#38cdb9', 'violet'),
  hangzhou: city(7, '#259beb', 'mist', [96, 86]),
  wuhan: city(8, '#2795d5', 'gold', [80, 91]),
  nanjing: city(9, '#9857ed', 'dusk', [170, 93]),
  xian: city(10, '#5089ff', 'gold', [115, 95]),
  changsha: city(11, '#fb4bb9', 'violet'),
  zhengzhou: city(12, '#ff773f', 'blue', [95, 122]),
  suzhou: city(13, '#44cd99', 'blue'),
  tianjin: city(14, '#f44571', 'rose', [96, 121]),
  qingdao: city(15, '#44b7fc', 'noon', [163, 65]),
  ningbo: city(16, '#6260df', 'gold', [48, 94]),
  shijiazhuang: city(17, '#ec393d', 'gold', [152, 97]),
  xuzhou: city(18, '#f99430', 'mist', [55, 98]),
  wuxi: city(19, '#ff7632', 'dusk', [58, 109]),
  nanning: city(20, '#42cb64', 'noon', [58, 62]),
  nanchang: city(21, '#8748d1', 'rose', [166, 107]),
}
export const routeFor = (id: string) => routes[id.split('-')[0]] ?? routes.shanghai

// Keep the original scene ids in the inventory so previously purchased weather stays equipped.
export const skyThemes = [
  {
    id: 'concourse',
    weather: 'clear',
    name: '晴空',
    text: '天光照进站台，城市轮廓清晰可见。',
    accent: '#65d5ff',
  },
  {
    id: 'tide',
    weather: 'rain',
    name: '沿江细雨',
    text: '细雨掠过江面，湿润的站台倒映着列车灯光。',
    accent: '#49e4ff',
  },
  {
    id: 'petal',
    weather: 'mist',
    name: '临江薄雾',
    text: '薄雾沿水岸升起，远处的楼群渐隐在天光里。',
    accent: '#c4dfff',
  },
  {
    id: 'snow',
    weather: 'snow',
    name: '临岸初雪',
    text: '低云染上银灰，细雪在风里打着旋落向江心。',
    accent: '#d2efff',
  },
  {
    id: 'rainbow',
    weather: 'rainbow',
    name: '雨过初虹',
    text: '雨幕渐退，日光折出彩虹，夜间只留一弯银白月虹。',
    accent: '#ffcb9c',
  },
  {
    id: 'rays',
    weather: 'rays',
    name: '云隙流光',
    text: '云层裂开一道缝，成束的光斜落在远岸。',
    accent: '#ffde94',
  },
  {
    id: 'cirrus',
    weather: 'cirrus',
    name: '万里卷云',
    text: '高空的冰晶随风舒展，留下羽毛般的云丝。',
    accent: '#81f0ee',
  },
  {
    id: 'mackerel',
    weather: 'mackerel',
    name: '鱼鳞云海',
    text: '细小的云团一排排铺向天边，像水面泛起的涟漪。',
    accent: '#fff1c9',
  },
  {
    id: 'squall',
    weather: 'squall',
    name: '横江骤雨',
    text: '江风卷起斜密的雨脚，站台水洼漾开一圈圈波纹。',
    accent: '#7ce1dc',
  },
  {
    id: 'storm',
    weather: 'storm',
    name: '远空雷云',
    text: '深紫色的积雨云压向远岸，云间偶尔透出枝状闪电。',
    accent: '#cbb5ff',
  },
  {
    id: 'halo',
    weather: 'halo',
    name: '冰晶光晕',
    text: '薄云里的冰晶折射日月光，在天空围出一圈彩晕。',
    accent: '#b2e5ff',
  },
  {
    id: 'pillars',
    weather: 'pillars',
    name: '寒空光柱',
    text: '冰晶映出一道竖直的日光，夜里江岸灯火化作光柱。',
    accent: '#ffaf9b',
  },
  {
    id: 'galaxy',
    weather: 'galaxy',
    name: '澄空星河',
    text: '空气澄澈，入夜后银河浮现，偶有流星划过。',
    accent: '#afbdff',
  },
] as const
export type Weather = (typeof skyThemes)[number]['weather']
export const weatherFor = (id: string): Weather => skyThemes.find((sky) => sky.id === id)?.weather ?? 'clear'
export const wetWeather = (weather?: Weather) =>
  weather === 'rain' || weather === 'squall' || weather === 'rainbow'
export const times = { dawn: '清晨', day: '白天', dusk: '黄昏', night: '夜晚' } as const
export type TimeOfDay = keyof typeof times
export function periodAt(hour: number): TimeOfDay {
  if (hour < 5 || hour >= 19) return 'night'
  if (hour < 7) return 'dawn'
  if (hour < 17) return 'day'
  return 'dusk'
}

// Keep each skyline's seed, sun position, river and route colours across lighting changes.
export function stationRoute(board: string, scene: string, period: TimeOfDay): CityRoute {
  const base = routeFor(board)
  const weather = weatherFor(scene)
  const { seed } = base
  const day = period === 'day' || period === 'dawn'
  const tint: Record<TimeOfDay, Light> = {
    dawn: 'morning',
    day: ['jade', 'noon'].includes(base.light) ? base.light : 'noon',
    dusk: ['dusk', 'gold', 'rose'].includes(base.light) ? base.light : seed % 2 ? 'dusk' : 'gold',
    night: base.light === 'violet' ? 'midnight' : 'blue',
  }
  const x = base.sun?.[0] ?? 48 + ((seed * 29) % 124)
  const y =
    period === 'day'
      ? 31 + ((seed * 11) % 34)
      : period === 'night'
        ? 23 + ((seed * 7) % 38)
        : Math.min(109, base.sun?.[1] ?? 93)
  // Leave room for the full ice halo above the roofs and below the platform canopy.
  const sun: [number, number] =
    weather === 'halo' || weather === 'pillars'
      ? [Math.min(111, Math.max(54, x)), Math.max(43, Math.min(76, y))]
      : [x, y]
  return { ...base, weather, period, light: tint[period], day, sun }
}
