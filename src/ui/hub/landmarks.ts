import { vesselFor } from './ferries'
import { asset } from '../assets'
import { landmarkX, pearlX, shoreY, type CityRoute } from './cityRoutes'
import { lamp } from './nightTrain'

type Brush = CanvasRenderingContext2D
type Point = [number, number]
// Pixel positions in a waterfront illustration, measured from the bottom left.
// Use one uniform scale for cornices, wheel rims, bridges and their lights.
interface Facade {
  axis: number
  scale: number
  center?: number
  beacons?: Point[]
  road?: [Point, Point]
  wheel?: { hub: Point; radius: number }
  lift?: [Point, Point]
}

export const facades: Record<string, Facade> = {
  shanghai: {
    axis: 681,
    center: pearlX,
    scale: 0.267,
    beacons: [
      [681, 478],
      [328, 429],
      [453, 291],
    ],
    lift: [
      [681, 145],
      [681, 275],
    ],
  },
  guangzhou: {
    axis: 719,
    center: 249,
    scale: 0.294,
    beacons: [
      [719, 420],
      [392, 314],
    ],
  },
  beijing: { axis: 750, scale: 0.293 },
  shenzhen: { axis: 733, center: 248, scale: 0.31, beacons: [[733, 393]] },
  chengdu: {
    axis: 751,
    scale: 0.298,
    beacons: [
      [686, 388],
      [818, 391],
    ],
  },
  chongqing: {
    axis: 733,
    scale: 0.279,
    beacons: [
      [705, 421],
      [777, 393],
    ],
  },
  hangzhou: { axis: 746, center: 244, scale: 0.311 },
  wuhan: {
    axis: 744,
    center: 242,
    scale: 0.278,
    road: [
      [12, 72],
      [168, 72],
    ],
  },
  nanjing: {
    axis: 740,
    center: 248,
    scale: 0.259,
    beacons: [
      [740, 476],
      [859, 204],
    ],
  },
  xian: { axis: 728, scale: 0.279 },
  changsha: {
    axis: 728,
    center: 246,
    scale: 0.288,
    road: [
      [16, 40],
      [377, 24],
    ],
  },
  zhengzhou: { axis: 762, center: 243, scale: 0.273 },
  suzhou: { axis: 737, scale: 0.292 },
  tianjin: {
    axis: 730,
    center: 227,
    scale: 0.304,
    wheel: { hub: [730, 184], radius: 132 },
    road: [
      [529, 30],
      [933, 30],
    ],
  },
  qingdao: { axis: 762, scale: 0.319 },
  ningbo: {
    axis: 777,
    center: 231,
    scale: 0.337,
    road: [
      [498, 33],
      [968, 33],
    ],
  },
  shijiazhuang: { axis: 731, center: 245, scale: 0.287 },
  xuzhou: { axis: 704, center: 219, scale: 0.338 },
  wuxi: { axis: 758, center: 244, scale: 0.338 },
  nanning: { axis: 752, center: 234, scale: 0.323 },
  nanchang: { axis: 691, scale: 0.291 },
}
export function stationPoint(facade: Facade, [x, h]: Point): Point {
  return [(facade.center ?? landmarkX) + (x - facade.axis) * facade.scale, shoreY - h * facade.scale]
}

async function texture(file: string) {
  const image = new Image()
  image.src = asset(file + '.webp')
  try {
    await image.decode()
    return image
  } catch {
    // A missing illustration must not prevent boarding or switching maps.
    return null
  }
}
export async function loadWaterfront(city: string, route: CityRoute, theme: string) {
  const light = route.day ? 'day' : ['rose', 'gold'].includes(route.light) ? 'amber' : 'blue'
  const sky = theme === 'petal' ? 'amber' : light
  const [shore, district, clouds, boat] = await Promise.all([
    texture('shore-' + city),
    texture('district-' + light),
    theme === 'tide' ? null : texture('clouds-' + sky),
    route.river ? texture('ferry-' + vesselFor(city, route.day)) : null,
  ])
  return { shore, district, clouds, boat }
}
export type Waterfront = Awaited<ReturnType<typeof loadWaterfront>>

export function drawClouds(c: Brush, clouds: Waterfront['clouds'], route: CityRoute) {
  if (!clouds) return
  c.save()
  const { seed } = route
  if (seed % 2 === 0) {
    c.translate(305, 0)
    c.scale(-1, 1)
  }
  // The upper bank catches the last direct light, the others recede into haze.
  c.globalAlpha = 0.52
  c.drawImage(clouds, -59, 52, 390, 66)
  c.globalAlpha = 0.94
  c.drawImage(clouds, -117 + ((seed * 13) % 93), -35 + ((seed * 7) % 26), 391, 126)
  c.restore()
}

export function drawWaterfront(
  c: Brush,
  city: string,
  route: CityRoute,
  { shore, district }: Waterfront,
  mask = false,
) {
  const f = facades[city] ?? facades.shanghai
  const [left] = stationPoint(f, [0, 0])
  c.save()
  if (!mask) c.imageSmoothingQuality = 'high'
  if (district) {
    // The far bank continues behind the train windows. Keep the low hills
    // and the recessed space around each landmark free of duplicate towers.
    const width = 210
    const height = (width * district.naturalHeight) / district.naturalWidth
    c.globalAlpha = mask ? 1 : route.day ? 0.72 : 0.81
    c.drawImage(district, 282, shoreY - height, width, height)
    if (!shore || left > -5) {
      c.drawImage(district, left - width + 21, shoreY - height, width, height)
      if (!shore) c.drawImage(district, left, shoreY - height, 320, height)
    }
    c.globalAlpha = 1
  }
  if (shore) {
    const height = shore.naturalHeight * f.scale
    c.drawImage(shore, left, shoreY - height, shore.naturalWidth * f.scale, height)
    if (!mask) {
      for (const point of f.beacons ?? []) lamp(c, ...stationPoint(f, point), 2.5, '#ff5b55', 0.62)
    }
  }
  c.restore()
}
