import { stationRoute, type TimeOfDay, type CityRoute } from './cityRoutes'
import { celestialBody, type LightSample } from './dayCycle'
import { drawWaterfront, loadWaterfront, type Waterfront } from './landmarks'
import { skyTransmission } from './atmosphere'
import { lamp } from './nightTrain'
import { skylineWindow, stationMatrix } from './stationScene'

type Brush = CanvasRenderingContext2D
export type LightLayers = { first: Waterfront; last: Waterfront }

// All the weather cards for one city can share the decoded landmark images.
// Four slots also cover rapidly scrubbing backwards through twilight.
const images = new Map<TimeOfDay, Promise<Waterfront>>()
let location = ''
export async function prepareStation(
  board: string,
  theme: string,
  from: TimeOfDay,
  to: TimeOfDay,
): Promise<LightLayers> {
  const city = board.split('-')[0]
  if (city !== location) {
    location = city
    images.clear()
  }
  async function layer(period: TimeOfDay) {
    const route = stationRoute(board, theme, period)
    route.hideDisk = true
    const asset = images.get(period) ?? loadWaterfront(city, route)
    images.set(period, asset)
    return { ...(await asset), route }
  }
  const first = layer(from)
  const [a, b] = await Promise.all([first, from === to ? first : layer(to)])
  return { first: a, last: b }
}

type Surface = { canvas: HTMLCanvasElement; art: Waterfront }
const buffers = new WeakMap<HTMLCanvasElement, Map<string, Surface>>()

// Render the heavy static passes only once for each end of the current
// interval. At a boundary the previous end is reused as the new start.
export function surfaces(
  target: HTMLCanvasElement,
  identity: string,
  layers: LightLayers,
  paint: (c: Brush, art: Waterfront) => void,
) {
  const cache = buffers.get(target) ?? new Map<string, Surface>()
  buffers.set(target, cache)
  const get = (art: Waterfront) => {
    const key = [identity, art.route.weather, art.route.period, target.width, target.height].join('/')
    let frame = cache.get(key)
    if (frame) cache.delete(key)
    else {
      const canvas = document.createElement('canvas')
      canvas.width = target.width
      canvas.height = target.height
      paint(canvas.getContext('2d', { alpha: false })!, art)
      frame = { canvas, art }
    }
    cache.set(key, frame)
    if (cache.size > 2) cache.delete(cache.keys().next().value!)
    return frame
  }
  const first = get(layers.first)
  return { first, last: layers.first === layers.last ? first : get(layers.last) }
}

let disk: HTMLCanvasElement | undefined
// Only one sun or moon. The narrow foreground cut-out masks it where a
// tower crosses its path, without redrawing the whole waterfront.
function drawDisk(ctx: Brush, city: string, first: Waterfront, last: Waterfront, light: LightSample) {
  const { weather, seed, sun } = first.route
  if (
    !sun ||
    weather === 'rain' ||
    weather === 'snow' ||
    weather === 'rainbow' ||
    weather === 'squall' ||
    weather === 'storm'
  )
    return
  const { x, y, high, moon, opacity } = celestialBody(light.minute, seed, sun[0])
  if ((moon && (weather === 'galaxy' || weather === 'aurora')) || opacity === 0) return
  const visible = (route: CityRoute) => skyTransmission(route, x, y)
  const heightLimit = weather === 'stratus' ? 72 : 100
  const transmission = visible(first.route) * (1 - light.mix) + visible(last.route) * light.mix
  const alpha =
    opacity *
    transmission *
    Math.max(0, Math.min(1, (heightLimit - y) / 14)) *
    (weather === 'mist' ? 0.38 : 0.94)
  if (alpha < 0.001) return
  const bright = moon ? '#e1eefe' : high < 0.5 ? '#ffebb8' : '#fffdf2'
  if (!disk) {
    disk = document.createElement('canvas')
    disk.width = disk.height = 128
  }
  const d = disk.getContext('2d')!
  d.setTransform(4, 0, 0, 4, (16 - x) * 4, (16 - y) * 4)
  d.clearRect(x - 16, y - 16, 32, 32)
  lamp(d, x, y, moon ? 10 : 16, bright, 0.49)
  d.fillStyle = bright
  d.beginPath()
  d.arc(x, y, moon ? 2.35 : 3.8 - high, 0, Math.PI * 2)
  d.fill()
  d.save()
  d.globalCompositeOperation = 'destination-out'
  drawWaterfront(d, city, first.route, first, true)
  d.restore()
  ctx.globalAlpha = alpha
  ctx.drawImage(disk, x - 16, y - 16, 32, 32)
}

export function paintLight(
  ctx: Brush,
  board: string,
  frames: ReturnType<typeof surfaces>,
  light: LightSample,
  cover = false,
) {
  const { first, last } = frames
  const { canvas } = ctx
  ctx.save()
  ctx.resetTransform()
  ctx.drawImage(first.canvas, 0, 0)
  if (first !== last && light.mix > 0) {
    ctx.globalAlpha = light.mix
    ctx.drawImage(last.canvas, 0, 0)
  }
  // A very mild change in illumination continues through midday and midnight.
  const altitude = Math.cos(light.minute * (Math.PI / 720))
  ctx.fillStyle = altitude > 0 ? '#020d26' : '#fbeac6'
  ctx.globalAlpha = (altitude > 0 ? 0.095 : 0.045) * altitude * altitude
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.globalAlpha = 1
  if (cover) ctx.scale(1.2, 1.2)
  else {
    ctx.setTransform(...stationMatrix(canvas.width, canvas.height))
    skylineWindow(ctx)
  }
  drawDisk(ctx, board.split('-')[0], first.art, last.art, light)
  ctx.restore()
  canvas.dataset.period = light.period
  canvas.dataset.minute = String(Math.floor(light.minute))
  canvas.dataset.built = board
  canvas.dataset.weather = first.art.route.weather
}
