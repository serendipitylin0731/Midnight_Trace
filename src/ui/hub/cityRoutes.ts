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
export type Light = 'dusk' | 'blue' | 'jade' | 'gold' | 'mist' | 'noon' | 'violet' | 'rose' | 'marine'
export interface CityRoute {
  rail: typeof stationRail
  band: string
  day: boolean
  light: Light
  seed: number
  sky: [number, number, number, number]
  beacons: [number, number][]
  river?: [number, number, number, number]
  sun?: [number, number]
  bridge?: boolean
}
const city = (
  seed: number,
  band: string,
  light: Light,
  sun?: [number, number],
  bridge = false,
): CityRoute => ({
  rail: stationRail,
  band,
  light,
  seed,
  day: ['jade', 'mist', 'noon'].includes(light),
  sun,
  bridge,
  sky: seed % 2 ? [263, 73 - seed, 2, 14 + (seed % 5) * 6] : [12, 42 + seed, 264, 20 + (seed % 7) * 7],
  beacons:
    seed === 1
      ? [
          [pearlX, shoreY - 127],
          [196, shoreY - 106],
        ]
      : bridge
        ? [
            [25, 105],
            [126, 105],
          ]
        : [],
  river: [0, 213, shoreY + 6, 12],
})
export const routes: Record<string, CityRoute> = {
  shanghai: city(1, '#f13553', 'dusk', [155, 115]),
  guangzhou: city(2, '#fa4264', 'rose', [77, 116], true),
  beijing: city(3, '#668dca', 'blue'),
  shenzhen: city(4, '#1ddac9', 'jade', [70, 99]),
  chengdu: city(5, '#f55133', 'rose', [175, 95]),
  chongqing: city(6, '#38cdb9', 'violet', undefined, true),
  hangzhou: city(7, '#259beb', 'mist', [96, 86]),
  wuhan: city(8, '#2795d5', 'gold', [80, 91], true),
  nanjing: city(9, '#9857ed', 'dusk', [170, 93]),
  xian: city(10, '#5089ff', 'gold', [115, 95]),
  changsha: city(11, '#fb4bb9', 'violet'),
  zhengzhou: city(12, '#ff773f', 'blue', [95, 122]),
  suzhou: city(13, '#44cd99', 'blue', undefined, true),
  tianjin: city(14, '#f44571', 'rose', [96, 121], true),
  qingdao: city(15, '#44b7fc', 'noon', [163, 65]),
  ningbo: city(16, '#6260df', 'gold', [48, 94], true),
  shijiazhuang: city(17, '#ec393d', 'gold', [152, 97]),
  xuzhou: city(18, '#f99430', 'mist', [55, 98]),
  wuxi: city(19, '#ff7632', 'dusk', [58, 109]),
  nanning: city(20, '#42cb64', 'noon', [58, 62], true),
  nanchang: city(21, '#8748d1', 'rose', [166, 107]),
}
export const routeFor = (id: string) => routes[id.split('-')[0]] ?? routes.shanghai
