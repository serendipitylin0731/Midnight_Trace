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
export const weatherFor = (id: string) => (id === 'tide' ? 'rain' : id === 'petal' ? 'mist' : 'clear')
export type Weather = ReturnType<typeof weatherFor>
export const times = { auto: '同步', dawn: '清晨', day: '白天', dusk: '黄昏', night: '夜晚' } as const
export type TimeSetting = keyof typeof times
export type TimeOfDay = Exclude<TimeSetting, 'auto'>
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
  return { ...base, weather, period, light: tint[period], day, sun: [x, y] }
}
