// The station, the rail vehicle and its contact shadow share one camera.
// City coordinates belong to the distant panorama in a 480 × 270 frame.
export interface CityRoute {
  rail: [x: number, y: number, rise: number, drop: number]
  /** Height of the riverside edge at the right of the panorama. */
  quay: number
  band: string
  river?: [left: number, right: number, level: number, depth: number]
  beacons: [number, number][]
  sky: [number, number, number, number]
  sun?: [number, number]
  day?: boolean
}
export const stationRail: CityRoute['rail'] = [182, 145, 119, 69]
export const portalDepth = 9
export const routes: Record<string, CityRoute> = {
  shanghai: {
    rail: stationRail,
    quay: 210,
    band: '#f13553',
    river: [301, 480, 164, 7],
    beacons: [
      [352, 34],
      [440, 46],
      [413, 71],
      [282, 125],
      [303, 108],
    ],
    sky: [177, 103, 415, 25],
  },
  guangzhou: {
    rail: stationRail,
    quay: 253,
    band: '#fa4264',
    river: [191, 480, 157, 17],
    beacons: [
      [376, 9],
      [329, 102],
      [195, 126],
      [422, 95],
    ],
    sky: [292, 39, 151, 101],
  },
  beijing: {
    rail: stationRail,
    quay: 265,
    band: '#668dca',
    river: [136, 448, 159, 13],
    beacons: [
      [246, 84],
      [333, 106],
      [443, 73],
    ],
    sky: [121, 80, 317, 32],
  },
  shenzhen: {
    rail: stationRail,
    quay: 196,
    band: '#1ddac9',
    river: [248, 480, 157, 11],
    beacons: [
      [369, 28],
      [235, 93],
      [253, 104],
      [170, 127],
    ],
    sky: [209, 47, 341, 64],
    day: true,
  },
  chengdu: {
    rail: stationRail,
    quay: 221,
    band: '#f55133',
    river: [223, 398, 160, 13],
    beacons: [
      [348, 40],
      [384, 45],
      [294, 103],
    ],
    sky: [186, 79, 320, 21],
  },
  chongqing: {
    rail: stationRail,
    quay: 268,
    band: '#38cdb9',
    river: [234, 480, 174, 16],
    beacons: [
      [235, 107],
      [339, 52],
      [397, 57],
      [100, 37],
    ],
    sky: [168, 54, 298, 36],
  },
  hangzhou: {
    rail: stationRail,
    quay: 260,
    band: '#259beb',
    river: [156, 397, 154, 19],
    beacons: [[369, 63]],
    sky: [206, 51, 328, 32],
    day: true,
  },
  wuhan: {
    rail: stationRail,
    quay: 252,
    band: '#2795d5',
    river: [168, 430, 159, 20],
    beacons: [
      [295, 131],
      [237, 125],
      [380, 55],
    ],
    sky: [139, 86, 313, 35],
    sun: [188, 122],
  },
  nanjing: {
    rail: stationRail,
    quay: 212,
    band: '#9857ed',
    river: [214, 474, 168, 11],
    beacons: [
      [357, 37],
      [385, 112],
      [272, 121],
    ],
    sky: [302, 82, 170, 86],
    sun: [145, 161],
  },
  xian: {
    rail: stationRail,
    quay: 268,
    band: '#5089ff',
    beacons: [
      [367, 37],
      [80, 42],
      [104, 77],
    ],
    sky: [196, 83, 332, 26],
    sun: [221, 117],
  },
  changsha: {
    rail: stationRail,
    quay: 258,
    band: '#fb4bb9',
    river: [156, 371, 149, 16],
    beacons: [
      [379, 44],
      [232, 116],
      [80, 104],
    ],
    sky: [285, 59, 107, 89],
  },
  zhengzhou: {
    rail: stationRail,
    quay: 217,
    band: '#ff773f',
    river: [257, 480, 162, 18],
    beacons: [
      [381, 18],
      [182, 106],
      [224, 127],
    ],
    sky: [316, 69, 131, 92],
  },
  suzhou: {
    rail: stationRail,
    quay: 237,
    band: '#44cd99',
    river: [209, 389, 154, 12],
    beacons: [
      [411, 56],
      [349, 70],
      [220, 128],
    ],
    sky: [158, 91, 294, 39],
  },
  tianjin: {
    rail: stationRail,
    quay: 260,
    band: '#f44571',
    river: [187, 480, 158, 20],
    beacons: [
      [376, 49],
      [322, 126],
      [431, 123],
      [175, 80],
    ],
    sky: [299, 47, 146, 96],
  },
  qingdao: {
    rail: stationRail,
    quay: 263,
    band: '#44b7fc',
    river: [163, 460, 151, 18],
    beacons: [[415, 118]],
    sky: [352, 66, 172, 72],
    day: true,
  },
  ningbo: {
    rail: stationRail,
    quay: 255,
    band: '#6260df',
    river: [136, 465, 141, 21],
    beacons: [
      [198, 85],
      [433, 66],
      [328, 90],
    ],
    sky: [371, 48, 176, 71],
    sun: [263, 100],
  },
  shijiazhuang: {
    rail: stationRail,
    quay: 201,
    band: '#ec393d',
    beacons: [
      [378, 16],
      [207, 108],
      [313, 83],
    ],
    sky: [243, 45, 348, 77],
    sun: [145, 112],
  },
  xuzhou: {
    rail: stationRail,
    quay: 223,
    band: '#f99430',
    river: [210, 464, 141, 20],
    beacons: [[396, 92]],
    sky: [326, 41, 161, 59],
    sun: [219, 106],
    day: true,
  },
  wuxi: {
    rail: stationRail,
    quay: 241,
    band: '#ff7632',
    river: [209, 353, 158, 17],
    beacons: [
      [375, 18],
      [312, 106],
      [116, 73],
    ],
    sky: [335, 36, 191, 83],
  },
  nanning: {
    rail: stationRail,
    quay: 245,
    band: '#42cb64',
    river: [162, 393, 155, 11],
    beacons: [
      [279, 92],
      [245, 103],
    ],
    sky: [415, 34, 205, 100],
    day: true,
  },
  nanchang: {
    rail: stationRail,
    quay: 222,
    band: '#8748d1',
    river: [202, 480, 158, 20],
    beacons: [
      [366, 23],
      [250, 108],
      [237, 115],
    ],
    sky: [345, 38, 176, 83],
    sun: [151, 129],
  },
}
export const routeFor = (id: string) => routes[id.split('-')[0]] ?? routes.shanghai
