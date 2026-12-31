import { centerX, shoreY, type CityRoute } from './cityRoutes'
import { drawWaterfront, drawClouds, type Waterfront } from './landmarks'
import { atmosphere } from './atmosphere'
import { distantWeather } from './skyEffects'

type Brush = CanvasRenderingContext2D
export function rng(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
function gradient(c: Brush, x: number, y: number, u: number, v: number, ...colors: string[]) {
  const g = c.createLinearGradient(x, y, u, v)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}
// The rain is drawn in the outdoor aperture, behind the parapet and roof.
// These two depths use different fall speeds, lengths and wind shear.
export function precipitation(c: Brush, route: CityRoute, t: number) {
  const { weather, seed } = route
  if (weather === 'snow') {
    for (let layer = 0; layer < 3; layer++) {
      const rand = rng(seed * 701 + layer)
      c.fillStyle = ['#deecfa61', '#f1f7ffc2', '#ffffffdd'][layer]
      c.beginPath()
      for (let i = 0; i < 285 - layer * 95; i++) {
        const y = ((rand() * 255 + t * (9 + layer * 9 + rand() * 12)) % 255) - 3
        const x = rand() * 415 - 64 + y * (0.11 + layer * 0.04) + Math.sin(t * 0.77 + i) * (layer + 1) * 2.3
        const r = (0.18 + rand() * 0.27) * (1 + layer * 0.62)
        c.moveTo(x + r, y)
        c.ellipse(x, y, r * 0.86, r * 1.28, -0.34, 0, Math.PI * 2)
      }
      c.fill()
    }
    return
  }
  if (weather !== 'rain' && weather !== 'squall' && weather !== 'rainbow') return
  const squall = weather === 'squall'
  const count = squall ? 2.6 : weather === 'rainbow' ? 0.12 : 1.2
  const breeze =
    (seed % 2 ? 1 : -1) * (squall ? 0.43 + Math.sin(t * 0.92) * 0.045 : 0.08 + (seed % 4) * 0.025)
  for (let depth = 0; depth < 2; depth++) {
    const random = rng(411 * route.seed + depth)
    const daylight = route.daylight ?? Number(route.day)
    c.strokeStyle = depth
      ? 'rgba(' + [189 + 48 * daylight, 220 + 31 * daylight, 255, 0.4 + 0.024 * daylight].join(',') + ')'
      : 'rgba(' + [183 + 42 * daylight, 223 + 22 * daylight, 255, 0.21 + 0.025 * daylight].join(',') + ')'
    c.lineWidth = depth ? 0.33 : 0.22
    c.beginPath()
    for (let i = 0; i < count * (depth ? 135 : 300); i++) {
      const speed = ((depth ? 148 : 84) + random() * 52) * (squall ? 1.48 : 1)
      const y = ((random() * 270 + t * speed) % 270) - 9
      const x = random() * (squall ? 580 : 380) - (squall ? 145 : 42) + y * breeze
      const size = speed * (depth ? 0.031 : 0.019)
      c.moveTo(x, y)
      c.lineTo(x + size * breeze, y + size)
    }
    c.stroke()
  }
}

// Backlit ridges get paler with distance. Each valley holds its own narrow
// bank of mist, behind the next ridge and the city's waterfront.
function mountainPass(c: Brush, route: CityRoute) {
  const [ridge, air] = {
    dawn: ['#476887', '#ffdfc1'],
    day: ['#235d80', '#d6edf0'],
    dusk: ['#3c4867', '#ffc49f'],
    night: ['#071932', '#547690'],
  }[route.period ?? (route.day ? 'day' : 'night')]
  const rand = rng(4381 * route.seed)
  const valleyCenter = 57 + ((route.seed * 29) % 85)
  for (let i = 0; i < 3; i++) {
    const base = 80 + i * 15
    const profile = new Float32Array(961)
    // Independent ridgelines with broad mountain shoulders, finer crags
    // and a valley fixed to the city regardless of the sun's position.
    for (let step = 128; step >= 2; step /= 2) {
      const relief = step ** 0.75 * 0.56
      let a = 0
      let b = rand() - 0.5
      for (let j = 0; j < profile.length; j++) {
        if (j % step === 0) {
          a = b
          b = rand() - 0.5
        }
        profile[j] += (a + (b - a) * ((j % step) / step)) * relief
      }
    }
    c.beginPath()
    c.moveTo(0, shoreY)
    for (let j = 0; j < profile.length; j++) {
      const x = j * 0.5
      const valley = (x - valleyCenter - i * 8) / 29
      c.lineTo(x, base + profile[j] + 13 / (1 + valley * valley))
    }
    c.lineTo(480, shoreY)
    c.closePath()
    const slope = c.createLinearGradient(0, base - 10, 0, base + 21)
    slope.addColorStop(0, ridge + ['79', 'b6', 'e0'][i])
    slope.addColorStop(1, air + 'b8')
    c.fillStyle = slope
    c.fill()
    c.save()
    c.scale(1, 0.12)
    for (let j = 0; j < 8; j++) {
      const x = j * 45 + rand() * 30
      const y = (base + 7 + rand() * 9) / 0.12
      const radius = 45 + rand() * 59
      const haze = c.createRadialGradient(x, y, 0, x, y, radius)
      haze.addColorStop(0, air + '81')
      haze.addColorStop(1, air + '00')
      c.fillStyle = haze
      c.fillRect(x - radius, y - radius, radius * 2, radius * 2)
    }
    c.restore()
  }
}

export function drawHarbor(c: Brush, city: string, route: CityRoute, art: Waterfront, still = false) {
  const { seed, day, weather } = route
  const r = rng(seed * 219 + 38)
  const overcast = weather === 'rain' || weather === 'storm' || weather === 'squall'
  atmosphere(c, route, rng(seed * 1001))
  drawClouds(c, art.clouds, route)
  if (still) distantWeather(c, route, 0, true)
  if (weather === 'stratus') {
    mountainPass(c, route)
  } else if (['xuzhou', 'hangzhou', 'wuxi', 'chongqing', 'changsha', 'nanning', 'xian'].includes(city)) {
    for (let j = 0; j < 3; j++) {
      c.beginPath()
      c.moveTo(0, shoreY)
      let y = 0
      for (let x = 0; x < 481; x += 1.3) {
        y = 0.91 * y + r() * 3 - 1.5
        c.lineTo(x, 106 + j * 12 + y + Math.cos(x * 0.051 + j + seed) * 7 + Math.sin(0.114 * x + seed) * 3)
      }
      c.lineTo(481, shoreY)
      c.fillStyle = day ? '#14466b61' : '#2526508c'
      c.fill()
    }
  }
  drawWaterfront(c, city, route, art)
  // Haze is deepest at the river, leaving the tops of towers and the near station in focus.
  if (overcast || weather === 'mist' || weather === 'snow') {
    const mist = weather === 'mist'
    const snow = weather === 'snow'
    const tone = day
      ? mist
        ? '#dae5e7'
        : snow
          ? '#c5d8e9'
          : '#26374e'
      : mist
        ? '#8197b2'
        : snow
          ? '#7e99ae'
          : '#122541'
    const horizon = c.createLinearGradient(0, 0, 0, shoreY)
    horizon.addColorStop(0, tone + '00')
    horizon.addColorStop(0.55, tone + (mist ? '34' : snow ? '48' : weather === 'rain' ? '28' : '51'))
    horizon.addColorStop(1, tone + (mist ? 'ae' : snow ? 'a1' : weather === 'rain' ? '5a' : '81'))
    c.fillStyle = horizon
    c.fillRect(0, 0, 480, shoreY)
    if (mist || snow) {
      const random = rng(73 * seed)
      // Mist sits in shallow, discontinuous banks above the far shore.
      c.save()
      c.beginPath()
      c.rect(0, 0, 480, shoreY)
      c.clip()
      c.scale(1, 0.21)
      for (let i = 0; i < 17; i++) {
        const x = random() * 330,
          y = (100 + random() * 52) / 0.21,
          r = 43 + random() * 68
        const fog = c.createRadialGradient(x, y, 0, x, y, r)
        fog.addColorStop(0, tone + (mist ? '70' : '2d'))
        fog.addColorStop(1, tone + '00')
        c.fillStyle = fog
        c.fillRect(x - r, y - r, r * 2, r * 2)
      }
      c.restore()
    }
  }
  c.fillStyle = day ? '#315875' : '#101032'
  c.fillRect(0, shoreY - 0.65, 480, 1)
  // Rippling reflection below the far bank. Work directly from this camera's
  // skyline so changes to buildings, lighting or the sky also affect the river.
  const w = c.canvas.width,
    h = c.canvas.height
  const reflection = document.createElement('canvas')
  reflection.width = w
  reflection.height = Math.ceil((h * shoreY) / 270)
  reflection.getContext('2d')!.drawImage(c.canvas, 0, 0)
  c.fillStyle = gradient(
    c,
    0,
    shoreY,
    0,
    260,
    day ? (overcast ? '#426173' : '#518fa8') : '#263e5c',
    '#0d223e',
  )
  c.fillRect(0, shoreY, 480, 270 - shoreY)
  c.save()
  for (let i = 0; i < 119; i += 0.44) {
    c.globalAlpha = 0.35 + r() * 0.48
    const shift = (r() - 0.5) * (1 + i * 0.056)
    c.drawImage(
      reflection,
      0,
      ((shoreY - 2 - i * 0.62 - r() * 1.7) * h) / 270,
      w,
      h / 270,
      shift,
      shoreY + i,
      480,
      0.58,
    )
  }
  c.restore()
  if (weather === 'mist') {
    c.fillStyle = gradient(c, 0, shoreY, 0, shoreY + 34, day ? '#c9dce7b8' : '#7f9ebf8c', '#93bdd900')
    c.fillRect(0, shoreY, 480, 36)
  }
  for (let i = 0; i < 1640; i++) {
    const x = r() * centerX,
      y = r() * (centerX - x) * 0.37
    c.fillStyle = ['#9cbbff75', '#fff0bc80', '#0721438c', '#1716409c'][i % 4]
    c.fillRect(x, shoreY + y, r() * (1 + y * 0.11), 0.15 + r() * 0.25)
  }
}
