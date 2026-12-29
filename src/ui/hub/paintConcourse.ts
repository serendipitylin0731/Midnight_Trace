import { drawStation, skylineWindow, railWindow, stationMatrix } from './stationScene'
import { routeFor, type CityRoute } from './cityRoutes'
import { drawTrain, makeCab, lamp, path } from './nightTrain'
type Brush = CanvasRenderingContext2D
const radians = Math.PI * 2
function ferry(c: Brush, t: number, [a, b, y, d]: NonNullable<CityRoute['river']>, day = false) {
  const water = day ? '#ffffdf' : '#ffd594'
  c.save()
  c.beginPath()
  c.rect(a, y - 8, b - a, d + 8)
  c.clip()
  const p = ((t + 4.2) % 31) / 31
  const x = a - 35 + (b - a + 70) * p
  for (let i = 0; i < 52; i++) {
    const k = i * 492.273
    const delta = Math.cos(t * 2.4 + k)
    const xx = a + (k % 1) * (b - a) + Math.sin(t * 0.78 + i) * 2
    c.globalAlpha = 0.14 + 0.13 * delta
    c.fillStyle = i % 5 < 3 ? '#89eaff' : water
    c.fillRect(xx, y + ((k * 42) % 1) * d, 3 + delta * 2, 0.34 + (i % 3) * 0.11)
  }
  c.globalAlpha = Math.min(1, Math.max(0, (x - a) / 16), Math.max(0, (b - x) / 16))
  c.translate(x, y + 1 + 0.2 * Math.sin(t * 3))
  const m = Math.min(0.6, d * 0.046)
  c.scale(m, m)
  path(c, '#a5edff90', -14, 0, -32, 3, -8, 1, 12, 0)
  path(c, '#23314c', -15, -2, 16, -2, 11, 0.2, -12, 0.2)
  path(c, '#c4e5ff', -14, -4, 9, -4, 12, -2, -14, -2)
  path(c, '#29335c', -12, -6, 6, -6, 10, -4, -12, -4)
  c.fillStyle = '#ffd675'
  c.fillRect(-11, -6, 18, 0.35)
  c.fillRect(-3, -8, 0.45, 2)
  for (let k = 0; k < 9; k++) {
    c.fillStyle = day ? '#354568' : '#ffbe64'
    c.fillRect(k * 2.4 - 12, -3.8, 1.84, 1.35)
    c.fillStyle = '#fff9d5'
    c.fillRect(k * 2 - 11, -5.5, 1.4, 1.16)
    c.fillStyle = day ? '#fffbe98a' : '#ffb581a0'
    c.fillRect(-12 + Math.sin(t * 3 + k * 26) * 4, 1 + k * 0.73, (10 - k) * 2, 0.45)
  }
  lamp(c, 10, -3, 6, '#fff6b9', 0.82)
  lamp(c, -3, -8, 2.3, '#ff6970', 0.95)
  lamp(c, -12, -2, 3.3, '#ff9255')
  for (let j = 0; j < 12; j++) {
    const n = (t * 10 + j * 2.42) % 27
    c.fillStyle = '#deffffb0'
    c.fillRect(-12 - n, 0.48 + n * 0.083 + Math.sin(j * 50) * 0.74, 2.2, 0.19)
  }
  c.restore()
}
function flight(c: Brush, t: number, route: CityRoute) {
  const [x1, y1, x2, y2] = route.sky
  const u = (t / 22 + 0.26) % 1
  c.save()
  c.globalAlpha = Math.min(1, 12 * u, 10 * (1 - u)) * 0.8
  c.translate(x1 + (x2 - x1) * u, y1 + (y2 - y1) * u)
  c.scale(0.58, 0.58)
  c.rotate(Math.atan2(y2 - y1, x2 - x1))
  const tail = c.createLinearGradient(-67, 0, 0, 0)
  tail.addColorStop(0, '#ffdeb900')
  tail.addColorStop(0.65, '#ffebc358')
  tail.addColorStop(1, '#ffffffe3')
  for (const i of [-1, 1]) path(c, tail, -3, i * 0.7, -66, i * 2, -3, i * 0.41)
  path(
    c,
    '#fffff4',
    -4,
    0,
    -5,
    -1.4,
    -2,
    -0.6,
    0,
    -0.6,
    -1,
    -4,
    0,
    -4,
    2,
    -0.6,
    4,
    0,
    2,
    0.65,
    0,
    4,
    -1,
    4,
    0,
    0.6,
    -2,
    0.6,
    -5,
    1.4,
  )
  lamp(c, -1, -3.7, 2, '#ff524d', Math.max(0, Math.sin(t * 4)) ** 10)
  c.restore()
}
function fireworks(c: Brush, t: number) {
  for (let i = 0; i < 3; i++) {
    const n = (t + i * 2.18) % 6.54
    if (n > 2.95) continue
    const x = 221 + i * 41,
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
      c.globalAlpha = 0.95 * Math.max(0, 1 - dt * (0.49 + 0.02 * (k % 11)))
      c.beginPath()
      c.moveTo(x + px, y + py + dt * dt * 4)
      c.lineTo(x + px * 0.91, y + py * 0.91 + dt * dt * 3.4)
      c.stroke()
    }
    c.restore()
  }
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
const crossings: Record<string, number[]> = {
  chongqing: [202, 143, 352, 150],
  guangzhou: [164, 150, 254, 152],
  wuhan: [99, 128, 286, 140],
  tianjin: [282, 147, 423, 144],
  ningbo: [298, 128, 406, 128],
  shijiazhuang: [193, 154, 300, 150],
  nanning: [155, 143, 249, 142],
}
function skyline(c: Brush, city: string, route: CityRoute, t: number) {
  c.save()
  skylineWindow(c, route)
  flight(c, t, route)
  if (crossings[city]) bridge(c, t, crossings[city])
  if (route.river) ferry(c, t, route.river, route.day)
  if (route.sun) lamp(c, ...route.sun, 55, '#ff803d', 0.22 + Math.sin(t * 0.58) * 0.09, 0.75)
  if (city === 'changsha') fireworks(c, t)
  for (const [i, [x, y]] of route.beacons.entries()) {
    const blink = Math.max(0, Math.cos(t * 3.1 + i * 2)) ** 6
    lamp(c, x, y, 4.5, '#ff5936', 0.23 + 0.72 * blink)
  }
  if (city === 'tianjin') {
    for (let k = 0; k < 35; k++) {
      const theta = t * 0.055 + (k * radians) / 35
      lamp(c, 376 + 42 * Math.cos(theta), 90 + 41 * Math.sin(theta), 1.7, k % 3 ? '#ff5e5f' : '#ffdc81', 0.95)
    }
  }
  if (city === 'guangzhou' || city === 'shanghai' || city === 'chengdu' || city === 'zhengzhou') {
    const [x, y] = route.beacons[0]
    const top = city === 'shanghai' ? 42 : y
    const h = 140 - top
    for (let k = 0; k < 7; k++) {
      const u = (t * 0.12 + k / 7) % 1
      lamp(
        c,
        x,
        top + h * (1 - u),
        city === 'shanghai' ? 4.9 : 8,
        k % 2 ? '#f889ff' : '#78dcff',
        Math.sin(Math.PI * u) * 0.44,
        0.54,
      )
    }
  }
  c.restore()
  // Small concentric ripples on wet platform tiles. Never cover the sky or glass.
  for (let i = 0; i < 8; i++) {
    const ring = (i * 0.31 + t * 0.56) % 1
    const x = 150 + ((i * 124.37 + Math.floor(i * 0.31 + t * 0.56) * 49) % 276)
    const y = 218 + ((i * 17.33 + Math.floor(i * 0.31 + t * 0.56) * 25) % 52)
    c.strokeStyle = 'rgba(198,235,255,' + (1 - ring) * 0.32 + ')'
    c.lineWidth = 0.29
    c.beginPath()
    c.ellipse(x, y, 1 + ring * 9, ring * 2, 0, 0, radians)
    c.stroke()
  }
}

// The static pass is independent of motion settings. It uses an off-screen
// illustration only as distant scenery, with a new rail bed and platform.
function canvasScale(element: HTMLCanvasElement) {
  const s = Math.min(4, Math.max(element.clientWidth / 480, element.clientHeight / 270) * devicePixelRatio)
  return { w: Math.round(480 * s), h: Math.round(270 * s) }
}
function project(element: HTMLCanvasElement, ctx: Brush, w: number, h: number) {
  element.width = w
  element.height = h
  ctx.setTransform(...stationMatrix(w, h))
}
export function buildStation(
  element: HTMLCanvasElement,
  board: string,
  title: string,
  index: number,
  cityArt: HTMLImageElement,
  theme: HTMLImageElement | null,
) {
  const ctx = element.getContext('2d', { alpha: false })
  if (!ctx) return
  const route = routeFor(board)
  const build = () => {
    const { w, h } = canvasScale(element)
    if (!w || !h) return
    if (element.width === w && element.height === h && element.dataset.built === board) return
    project(element, ctx, w, h)
    drawStation(ctx, { city: cityArt, theme, route, title, index })
    element.dataset.built = board
  }
  build()
  const observer = new ResizeObserver(build)
  observer.observe(element)
  return () => observer.disconnect()
}

export function animateCity(element: HTMLCanvasElement, board: string, time: { current: number }, index = 1) {
  const ctx = element.getContext('2d')
  if (!ctx) return
  const city = board.split('-')[0]
  const route = routeFor(board)
  const cab = makeCab(route.band, index)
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
    skyline(ctx, city, route, t)
    ctx.save()
    railWindow(ctx)
    drawTrain(ctx, route, t, cab)
    ctx.restore()
  }
  const fit = () => {
    const { w, h } = canvasScale(element)
    if (!w || !h || (element.width === w && element.height === h)) return
    project(element, ctx, w, h)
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
