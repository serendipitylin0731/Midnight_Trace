import { crossing, ferry } from './ferries'
import {
  drawStation,
  drawParapet,
  skylineWindow,
  railWindow,
  deckWindow,
  stationMatrix,
} from './stationScene'
import { facades, drawWaterfront, stationPoint, type Waterfront } from './landmarks'
import { wetWeather, type CityRoute } from './cityRoutes'
import { paintLight, surfaces, type LightLayers } from './lightLayers'
import type { LightSample } from './dayCycle'
import { drawHarbor, precipitation } from './harbor'
import { distantWeather } from './skyEffects'
import { drawTrain, makeCab, lamp, path, windowLight } from './nightTrain'
export { prepareStation } from './lightLayers'
type Brush = CanvasRenderingContext2D
const radians = Math.PI * 2
function flight(c: Brush, t: number, route: CityRoute) {
  const [x1, y1, x2, y2] = route.sky
  const u = (t / 31 + 0.2) % 1
  const dx = x2 - x1,
    dy = y2 - y1
  c.save()
  c.globalAlpha = Math.min(1, 12 * u, 10 * (1 - u)) * (0.78 - 0.1 * (route.daylight ?? Number(route.day)))
  const x = x1 + dx * u,
    y = y1 + dy * u
  c.translate(x, y)
  // A side view keeps the tailfin upright on both east and westbound flights.
  c.scale(Math.sign(dx), 1)
  c.rotate(Math.atan2(dy, Math.abs(dx)))
  const tail = c.createLinearGradient(-32, 0, -1, 0)
  tail.addColorStop(0, '#ffd9ad00')
  tail.addColorStop(0.62, '#ffdeb621')
  tail.addColorStop(1, '#fff4dc89')
  path(c, tail, -1, 0.18, -32, 0.69, -32, -0.1, -1, 0)
  path(
    c,
    '#c7d9f1',
    -1.9,
    -0.08,
    -2.26,
    -0.87,
    -1.88,
    -0.87,
    -1.1,
    -0.19,
    1.52,
    -0.19,
    2.14,
    0.05,
    1.58,
    0.24,
    -1.33,
    0.21,
  )
  path(c, '#fff2d8', -1.43, -0.6, -0.59, -0.53, 0.6, -0.04, 0.1, 0.05, -1.6, -0.09)
  const light = route.daylight ?? Number(route.day)
  path(
    c,
    'rgb(' + [132 - 76 * light, 152 - 67 * light, 205 - 78 * light].join(',') + ')',
    0.64,
    0,
    -0.83,
    0.77,
    -1.27,
    0.77,
    -0.2,
    0,
  )
  lamp(c, 1.7, 0, 0.88, '#ffe4bd', 0.83)
  lamp(c, -1.9, -0.74, 0.98, '#ff4945', Math.max(0, Math.cos(t * 5)) ** 9)
  c.restore()
  return { x, y }
}
function fireworks(c: Brush, t: number, night: number) {
  c.save()
  c.globalAlpha = night
  for (let i = 0; i < 3; i++) {
    const n = (t + i * 2.18) % 6.54
    if (n > 2.95) continue
    const x = 81 + i * 42,
      y = 57 - 16 * (i % 2)
    const tint = ['#ff9860', '#ed89fe', '#ffdf8d'][i]
    if (n < 0.93) {
      lamp(c, x, 145 - (145 - y) * Math.sin(n * 1.66), 4, tint)
      continue
    }
    const dt = n - 0.93
    lamp(c, x, y, 28, tint, Math.exp(-dt * 8))
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.strokeStyle = tint
    c.lineWidth = 0.38
    for (let k = 0; k < 58; k++) {
      const a = k * 2.4
      const r = (16 + (k % 7) * 2.6) * (1 - Math.exp(-2.5 * dt))
      const px = Math.cos(a) * r,
        py = Math.sin(a) * r
      c.globalAlpha = night * 0.95 * Math.max(0, 1 - dt * (0.49 + 0.02 * (k % 11)))
      c.beginPath()
      c.moveTo(x + px, y + py + dt * dt * 4)
      c.lineTo(x + px * 0.91, y + py * 0.91 + dt * dt * 3.4)
      c.stroke()
    }
    c.restore()
  }
  c.restore()
}
function bridge(c: Brush, t: number, [x1, y1, x2, y2]: number[]) {
  for (let i = 0; i < 11; i++) {
    const dir = i % 2
    const u = (t * 0.065 + i * 0.4777) % 1
    const p = dir ? u : 1 - u
    const x = x1 + (x2 - x1) * p,
      y = y1 + (y2 - y1) * p + dir * 1.1
    const alpha = Math.min(1, u * 17, (1 - u) * 17)
    lamp(c, x, y, 2.65, dir ? '#ffb97c' : '#ff694b', alpha * 0.86, 0.65)
    lamp(c, x, y, 5.7, dir ? '#ffdda1' : '#ff614d', alpha * 0.6, 0.07)
  }
}
function skyline(
  c: Brush,
  city: string,
  t: number,
  waterfront: Waterfront,
  light: LightSample,
  layers: LightLayers,
  vessel: Waterfront,
) {
  const route = waterfront.route
  route.daylight = light.daylight
  c.save()
  skylineWindow(c)
  const sky = layers.first.route.period === 'night' ? layers.first.route : layers.last.route
  c.save()
  if (sky.weather !== 'storm') c.globalAlpha = light.night
  const movingSky = (sky.weather === 'storm' || light.night > 0) && distantWeather(c, sky, t)
  c.restore()
  const clear = route.weather === 'clear'
  const plane = clear && flight(c, t, route)
  const festival = city === 'changsha' && clear && light.night > 0
  if (festival) fireworks(c, t, light.night)
  // Remove distant traffic inside the actual building silhouettes. The river,
  // bridge lamps and tower lights are on the near side of this mask.
  if (plane || movingSky || festival) {
    c.save()
    if (plane && !festival && !movingSky) {
      c.beginPath()
      c.rect(plane.x - 34, plane.y - 11, 68, 22)
      c.clip()
    }
    c.globalCompositeOperation = 'destination-out'
    drawWaterfront(c, city, route, waterfront, true)
    c.restore()
  }
  const f = waterfront.shore && facades[city]
  if (f && f.road) bridge(c, t, [...stationPoint(f, f.road[0]), ...stationPoint(f, f.road[1])])
  if (route.river) ferry(c, t, route.river, city, vessel.route.day, vessel.boat)
  if (f) {
    f.beacons?.forEach((point, i) => {
      const blink = Math.max(0, Math.cos(t * 3.1 + i * 2)) ** 6
      lamp(c, ...stationPoint(f, point), 4.5, '#ff5936', 0.23 + 0.72 * blink)
    })
    if (f.wheel) {
      const [x, y] = stationPoint(f, f.wheel.hub)
      const radius = f.wheel.radius * f.scale
      for (let k = 0; k < 35; k++) {
        const theta = t * 0.055 + (k * radians) / 35
        lamp(
          c,
          x + radius * Math.cos(theta),
          y + radius * Math.sin(theta),
          1.7,
          k % 3 ? '#ff5e5f' : '#ffdc81',
          0.95,
        )
      }
    }
    if (f.lift) {
      const phase = (t * 0.22) % 1
      const [x, y] = stationPoint(f, f.lift[0])
      const [, top] = stationPoint(f, f.lift[1])
      lamp(c, x, y + (top - y) * phase, 5, '#ff97ab', 0.64 * Math.sin(phase * Math.PI), 0.46)
    }
  }
  precipitation(c, route, t)
  c.restore()
  // Small concentric ripples on wet platform tiles. Never cover the sky or glass.
  c.save()
  deckWindow(c)
  if (wetWeather(route.weather))
    for (let i = 0; i < (route.weather === 'squall' ? 21 : route.weather === 'rainbow' ? 3 : 8); i++) {
      const ring = (i * 0.31 + t * 0.56) % 1
      const x = 150 + ((i * 124.37 + Math.floor(i * 0.31 + t * 0.56) * 49) % 276)
      const y = 218 + ((i * 17.33 + Math.floor(i * 0.31 + t * 0.56) * 25) % 52)
      c.strokeStyle = 'rgba(198,235,255,' + (1 - ring) * 0.32 + ')'
      c.lineWidth = 0.29
      c.beginPath()
      c.ellipse(x, y, 1 + ring * 9, ring * 2, 0, 0, radians)
      c.stroke()
    }
  windowLight(c, route, t)
  c.restore()
}

// One camera and one static pass for the entire station, with or without traffic.
function canvasScale(element: HTMLCanvasElement) {
  const s = Math.min(4, Math.max(element.clientWidth / 480, element.clientHeight / 270) * devicePixelRatio)
  return { w: Math.round(480 * s), h: Math.round(270 * s) }
}
function project(element: HTMLCanvasElement, ctx: Brush, w: number, h: number) {
  element.width = w
  element.height = h
  ctx.setTransform(...stationMatrix(w, h))
}
// Thumbnails keep the same light layers and occlusion as the full scene.
export function drawCover(canvas: HTMLCanvasElement, board: string, layers: LightLayers, light: LightSample) {
  const frames = surfaces(canvas, board, layers, (target, art) => {
    const buffer = document.createElement('canvas')
    buffer.width = 576
    buffer.height = 324
    const ctx = buffer.getContext('2d')!
    ctx.scale(1.2, 1.2)
    drawHarbor(ctx, board.split('-')[0], art.route, art, true)
    precipitation(ctx, art.route, 0)
    target.drawImage(buffer, 0, 0)
  })
  paintLight(canvas.getContext('2d')!, board, frames, light, true)
}

export function buildStation(
  element: HTMLCanvasElement,
  glass: HTMLCanvasElement,
  board: string,
  title: string,
  index: number,
  layers: LightLayers,
  light: { current: LightSample },
  still = false,
) {
  const ctx = element.getContext('2d', { alpha: false })
  const front = glass.getContext('2d')
  if (!ctx || !front) return
  let frames: ReturnType<typeof surfaces> | undefined
  let glassLevel = -1
  function relight() {
    if (!ctx || !front || !frames) return
    paintLight(ctx, board, frames, light.current)
    const level = Math.round(light.current.daylight * 255)
    if (level !== glassLevel) {
      front.clearRect(0, 0, 480, 270)
      drawParapet(front, light.current.daylight)
      glassLevel = level
    }
  }
  const build = () => {
    const { w, h } = canvasScale(element)
    if (!w || !h) return
    if (element.width === w && element.height === h && frames) return
    element.width = w
    element.height = h
    project(glass, front, w, h)
    glassLevel = -1
    frames = surfaces(element, [board, title, index, still].join('/'), layers, (target, waterfront) => {
      const { route } = waterfront
      target.setTransform(...stationMatrix(w, h))
      drawStation(target, { city: board.split('-')[0], route, title, index, waterfront }, still)
      if (still) {
        target.save()
        skylineWindow(target)
        precipitation(target, route, 0)
        target.restore()
      }
    })
    if (layers.first.shore) element.dataset.shore = board
    element.hidden = false
    relight()
  }
  build()
  const observer = new ResizeObserver(build)
  observer.observe(element)
  return { relight, dispose: () => observer.disconnect() }
}

export function animateCity(
  element: HTMLCanvasElement,
  board: string,
  time: { current: number },
  index: number,
  layers: LightLayers,
  light: { current: LightSample },
  projectFrame: { current: ((time: number) => void) | undefined },
) {
  const ctx = element.getContext('2d')
  if (!ctx) return
  const city = board.split('-')[0]
  const cab = makeCab(layers.first.route.band, index)
  let passage = -1
  let vessel = layers.first
  let raf = 0,
    last = 0
  const draw = (now: number) => {
    raf = requestAnimationFrame(draw)
    if (last && now - last < 15) return
    time.current += last ? Math.min(0.067, (now - last) / 1000) : 0
    last = now
    paint(time.current)
  }
  const paint = (t: number) => {
    ctx.clearRect(0, 0, 480, 270)
    const waterfront = light.current.mix < 0.5 ? layers.first : layers.last
    const route = waterfront.route
    // Do not change the hull of a ferry already in the channel.
    const cycle = Math.floor((t + 3.5) / crossing)
    if (cycle !== passage) {
      passage = cycle
      vessel = waterfront
    }
    skyline(ctx, city, t, waterfront, light.current, layers, vessel)
    ctx.save()
    railWindow(ctx)
    drawTrain(ctx, route, t, cab)
    ctx.restore()
    projectFrame.current?.(t)
  }
  const fit = () => {
    const { w, h } = canvasScale(element)
    if (!w || !h) return
    if (element.width !== w || element.height !== h) project(element, ctx, w, h)
    paint(time.current)
  }
  const resize = new ResizeObserver(fit)
  resize.observe(element)
  fit()
  raf = requestAnimationFrame(draw)
  return () => {
    resize.disconnect()
    cancelAnimationFrame(raf)
  }
}
