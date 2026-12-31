import { vesselFor } from './ferries'
import { asset } from '../assets'
import { landmarkX, pearlX, shoreY, routes, type CityRoute } from './cityRoutes'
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
// Tint the actual cut-out once. The transparent skyline also remains the occlusion mask.
function litShore(image: HTMLImageElement | null, city: string, route: CityRoute) {
  if (!image || (routes[city]?.day === route.day && route.period !== 'dawn')) return image
  const layer = document.createElement('canvas')
  layer.width = image.naturalWidth
  layer.height = image.naturalHeight
  const c = layer.getContext('2d')!
  c.filter = route.day ? 'brightness(1.3) saturate(.85)' : 'brightness(.78) saturate(.94)'
  c.drawImage(image, 0, 0)
  c.filter = 'none'
  c.globalCompositeOperation = 'source-atop'
  const glow = c.createLinearGradient(0, 0, 0, layer.height)
  glow.addColorStop(0, route.period === 'dawn' ? '#ffac7070' : route.day ? '#b4e5ff3b' : '#162e6d56')
  glow.addColorStop(1, route.day ? '#9cc4de31' : '#0a1c4d52')
  c.fillStyle = glow
  c.fillRect(0, 0, layer.width, layer.height)
  return layer
}
export async function loadWaterfront(city: string, route: CityRoute) {
  const light = route.day ? 'day' : route.period === 'dusk' ? 'amber' : 'blue'
  const sky = route.period === 'dawn' ? 'amber' : light
  const [image, district, clouds, boat] = await Promise.all([
    texture('shore-' + city),
    texture('district-' + light),
    texture('clouds-' + sky),
    route.river ? texture('ferry-' + vesselFor(city, route.day)) : null,
  ])
  return { route, shore: litShore(image, city, route), district, clouds, boat }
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
  // Use the painted cumulus as a low, distant bank in high-cloud weather.
  // Keep the upper sky free for the fine texture of ice, rain and starlight.
  const [upper, lower] = {
    clear: [0.44, 0.42],
    mist: [0.06, 0.08],
    rain: [0.11, 0.18],
    snow: [0.07, 0.13],
    storm: [0.13, 0.17],
    rainbow: [0.18, 0.32],
    rays: [0.33, 0.21],
    cirrus: [0, 0.26],
    mackerel: [0, 0.16],
    squall: [0.06, 0.1],
    halo: [0, 0.12],
    galaxy: [0, 0.09],
    pillars: [0, 0.09],
    aurora: [0, 0.15],
  }[route.weather ?? 'clear']
  const strength = route.period === 'night' ? 0.6 : route.period === 'day' ? 1 : 0.83
  c.globalAlpha = lower * strength
  c.drawImage(clouds, -52, 79 + (seed % 4) * 3, 382, 44)
  if (upper) {
    c.globalAlpha = upper * strength
    c.drawImage(clouds, -87 + ((seed * 13) % 48), -23 + ((seed * 7) % 18), 404, 110)
  }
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
    const height = shore.height * f.scale
    c.drawImage(shore, left, shoreY - height, shore.width * f.scale, height)
    if (!mask) {
      for (const point of f.beacons ?? []) lamp(c, ...stationPoint(f, point), 2.5, '#ff5b55', 0.62)
    }
  }
  c.restore()
}
