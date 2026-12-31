import { type CityRoute } from './cityRoutes'

type Brush = CanvasRenderingContext2D
type Random = () => number
const tau = 2 * Math.PI
const clamp = (n: number) => Math.max(0, Math.min(1, n))

// A diffuse light source has no bright central point. Falloff and colour
// are independent, unlike the very small street lamps on the waterfront.
function scatter(c: Brush, x: number, y: number, rx: number, ry: number, color: string, alpha: number) {
  c.save()
  c.translate(x, y)
  c.scale(rx, ry)
  c.globalAlpha *= alpha
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, color)
  g.addColorStop(0.2, color + 'a3')
  g.addColorStop(0.52, color + '39')
  g.addColorStop(1, color + '00')
  c.fillStyle = g
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}

// Two translucent folded sheets. Only the lower edge is sharply defined.
// The illuminated air above it fades vertically over several dozen pixels.
const curtains = new WeakMap<CityRoute, HTMLCanvasElement>()
function northernLights(route: CityRoute) {
  const cached = curtains.get(route)
  if (cached) return cached
  const sheet = document.createElement('canvas')
  sheet.width = 796
  sheet.height = 222
  const c = sheet.getContext('2d')!
  const image = c.createImageData(sheet.width, sheet.height)
  const phase = route.seed * 0.38
  for (let j = 0; j < sheet.height; j++) {
    const y = j / 2
    for (let i = 0; i < sheet.width; i++) {
      const x = i / 2 + (y - 60) * 0.14
      const a = x * 0.026 + phase
      const fold = Math.sin(a * 1.9 + 0.7 * Math.sin(a * 1.3))
      const edge = 52 + 17 * Math.sin(a) + 7 * fold + 2 * Math.sin(a * 4.9 + fold)
      const h = edge - y
      const h2 = 72 + 12 * Math.sin(a * 0.76 - 1.9) + fold * 3 - y
      const ribbon = clamp(
        0.44 + 0.26 * Math.cos(a * 1.2) + 0.21 * Math.sin(a * 2.8) + 0.11 * Math.cos(a * 6 + fold),
      )
      const thread =
        0.88 + 0.06 * Math.sin(x * 1.53 + fold * 4) + 0.04 * Math.sin(x * 0.67) + 0.02 * Math.sin(x * 2.9)
      const light = ribbon * thread * clamp(0.7 + h * 0.13) * Math.exp(-Math.max(0, h) / (17 + fold * 5))
      const second = 0.25 * (1 - ribbon) * clamp(0.62 + h2 * 0.1) * Math.exp(-Math.max(0, h2) / 12)
      const violet = clamp((h - 11) / 20)
      const p = (j * sheet.width + i) * 4
      image.data[p] = 93 + 81 * violet
      image.data[p + 1] = 220 - 102 * violet
      image.data[p + 2] = 174 + 44 * violet
      image.data[p + 3] = (light + second) * 177
    }
  }
  c.putImageData(image, 0, 0)
  curtains.set(route, sheet)
  return sheet
}

function starlight(c: Brush, route: CityRoute, rand: Random) {
  const deep = route.weather === 'galaxy'
  const count = deep ? 720 : route.weather === 'aurora' ? 200 : 70
  for (let i = 0; i < count; i++) {
    const y = rand() * 102
    const x = i < 380 ? rand() * 320 : 62 + y * 1.4 + (rand() + rand() - 1) * 64
    const power = rand() ** 5
    c.globalAlpha = (0.29 + power * 0.65) * clamp(1 - y / 96)
    c.fillStyle = i % 7 ? '#e3efff' : '#ffe5c3'
    c.beginPath()
    c.arc(x, y, 0.12 + 0.26 * power, 0, tau)
    c.fill()
  }
}

function lightPillars(c: Brush, route: CityRoute, rand: Random) {
  const [x, y] = route.sun ?? [90, 45]
  if (route.period === 'night') {
    // Diffuse shafts around a few warm clusters of shore lights.
    for (let i = 0; i < 5; i++) {
      const u = 16 + i * 47 + rand() * 24
      const v = 116 + rand() * 18
      const h = 41 + rand() * 58
      const tone = i % 3 === 0 ? '#b7d8ef' : '#ffd5a3'
      scatter(c, u, v - 12, 6, h, tone, 0.14)
      scatter(c, u, v - 14, 2.6, h * 0.81, tone, 0.26)
    }
  } else if (route.period !== 'day') {
    scatter(c, x, y - 9, 8, 75, '#ffbc79', 0.23)
    scatter(c, x, y - 6, 3.2, 59, '#ffe3a8', 0.45)
  } else scatter(c, x, y, 14, 36, '#ffefd7', 0.28)
}

// All celestial light is below the cloud layer. The bright sky near a low
// sun is much wider than its disk, and is tinted by the air above the horizon.
export function lightSources(c: Brush, route: CityRoute, rand: Random) {
  const { period, weather } = route
  const night = period === 'night'
  const low = period === 'dusk' || period === 'dawn'
  const [x, y] = route.sun ?? [90, 45]
  c.save()
  if (
    night &&
    (weather === 'clear' || weather === 'galaxy' || weather === 'aurora' || weather === 'cirrus')
  ) {
    starlight(c, route, rand)
    c.globalAlpha = 1
  }
  if (night && weather === 'aurora') {
    c.globalAlpha = 0.96
    c.drawImage(northernLights(route), 0, 0, 398, 111)
  } else if (weather !== 'rainbow' && !(night && weather === 'galaxy')) {
    const blocked = weather === 'rain' || weather === 'squall' || weather === 'storm' || weather === 'snow'
    const color = night ? '#cbdfff' : low ? '#ffbd79' : '#fff4d8'
    if (!night) scatter(c, x, y, low ? 174 : 108, low ? 53 : 80, color, low ? 0.54 : 0.22)
    if (!blocked) {
      if (weather === 'pillars') lightPillars(c, route, rand)
      scatter(c, x, y, night ? 23 : 49, night ? 23 : 44, color, night ? 0.26 : 0.48)
      scatter(c, x, y, night ? 8 : 12, night ? 8 : 12, night ? '#d6edff' : '#fffcef', 0.54)
      c.globalAlpha = weather === 'mist' ? 0.42 : 0.89
      c.beginPath()
      c.arc(x, y, night ? 2.35 : low ? 3.85 : 2.85, 0, tau)
      c.fillStyle = night ? '#f2f7ff' : low ? '#fff3c6' : '#fffffa'
      c.fill()
    }
  }
  c.restore()
}

// Fracture a line recursively so large changes of direction carry fine
// branches. A storm flashes inside the cloud, without a screen-wide flare.
function sheetLightning(c: Brush, seed: number, alpha: number) {
  let n = (seed + 7) * 18371
  const rand = () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296
  const x = 39 + rand() * 132,
    y = 31 + rand() * 14
  c.save()
  c.globalAlpha = alpha
  scatter(c, x, y, 67, 26, '#cadbff', 0.42)
  scatter(c, x + 10, y + 5, 31, 12, '#e3eaff', 0.43)
  function fracture(ax: number, ay: number, bx: number, by: number, depth: number) {
    if (depth === 0) {
      c.lineTo(bx, by)
      return
    }
    const length = Math.hypot(bx - ax, by - ay)
    const mx = (ax + bx) / 2 + (rand() - 0.5) * length * 0.48
    const my = (ay + by) / 2 + (rand() - 0.5) * length * 0.18
    fracture(ax, ay, mx, my, depth - 1)
    if (depth === 3 && rand() > 0.45) {
      fracture(mx, my, mx + rand() * 24 - 12, my + rand() * 9, 2)
      c.moveTo(mx, my)
    }
    fracture(mx, my, bx, by, depth - 1)
  }
  c.beginPath()
  c.moveTo(x, y)
  fracture(x, y, x + rand() * 47 - 12, y + 33 + rand() * 32, 6)
  c.strokeStyle = '#dae5ff'
  c.lineWidth = 0.31
  c.shadowColor = '#c2dfff'
  c.shadowBlur = 3
  c.stroke()
  c.restore()
}

export function distantWeather(c: Brush, route: CityRoute, t: number, still = false) {
  if (route.weather === 'storm') {
    const cycle = t / 14 + route.seed * 0.33
    const phase = (cycle % 1) * 14
    if (!still && phase >= 1) return false
    sheetLightning(c, route.seed + Math.floor(cycle), still ? 0.72 : Math.sin(phase * Math.PI) ** 2 * 0.76)
    return true
  }
  if (still || route.period !== 'night') return false
  if (route.weather === 'aurora') {
    c.save()
    c.globalAlpha = 0.12 + 0.065 * Math.sin(t * 0.36)
    c.drawImage(northernLights(route), -10 + Math.sin(t * 0.21) * 8, Math.sin(t * 0.29) * 3, 398, 111)
    c.restore()
    return true
  }
  if (route.weather === 'galaxy') {
    const phase = (t % 28) / 1.1
    if (phase >= 1) return false
    const x = 176 - phase * 94,
      y = 4 + phase * 55
    c.save()
    c.globalAlpha = Math.sin(phase * Math.PI) * 0.86
    const g = c.createLinearGradient(x, y, x + 29, y - 17)
    g.addColorStop(0, '#f5fbff')
    g.addColorStop(1, '#7ca3ff00')
    c.strokeStyle = g
    c.lineWidth = 0.39
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + 29, y - 17)
    c.stroke()
    c.restore()
    return true
  }
  return false
}
