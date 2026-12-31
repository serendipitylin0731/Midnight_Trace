import { shoreY, type CityRoute } from './cityRoutes'
import { lamp } from './nightTrain'

type Brush = CanvasRenderingContext2D
type Random = () => number
const tau = Math.PI * 2

// These layers are painted before the skyline, so the city masks them and
// their colours carry through to the rippled reflection on the river.
function spectrum(c: Brush, x: number, y: number, radius: number, halo: boolean, night: boolean) {
  const width = halo ? 6 : 11
  const g = c.createRadialGradient(x, y, radius - width, x, y, radius + width)
  const hues = night
    ? ['#abd5ff00', '#d8ecff26', '#fbfaff79', '#d6eaff57', '#80cfff00']
    : ['#956aff00', '#9e6eff66', '#71b5ff94', '#76f6c584', '#fff98d98', '#ffb666a4', '#ff776383', '#ff947100']
  hues.forEach((color, i) => g.addColorStop(i / (hues.length - 1), color))
  c.fillStyle = g
  c.beginPath()
  c.arc(x, y, radius + width, 0, tau)
  c.fill()
  if (halo) {
    for (const side of [-1, 1]) lamp(c, x + side * radius, y, 10, night ? '#b8cbff' : '#ffc992', 0.48, 0.57)
  } else {
    const gleam = c.createRadialGradient(x, y, 0, x, y, radius)
    gleam.addColorStop(0, '#fffce400')
    gleam.addColorStop(0.91, night ? '#cbecff1c' : '#fffce436')
    gleam.addColorStop(1, '#fffce400')
    c.fillStyle = gleam
    c.fill()
  }
}

function shafts(c: Brush, x: number, y: number, color: string, random: Random) {
  const glow = c.createLinearGradient(x, y, x, shoreY)
  glow.addColorStop(0, color + 'df')
  glow.addColorStop(0.46, color + '5d')
  glow.addColorStop(1, color + '00')
  c.fillStyle = glow
  c.globalCompositeOperation = 'screen'
  const direction = x > 100 ? -1 : 1
  for (let i = 0; i < 38; i++) {
    const slope = direction * (random() * 1.55 - 0.4)
    const width = 0.014 + random() ** 3 * 0.21
    const start = 3 + random() * 8
    c.globalAlpha = 0.08 + random() * 0.23
    c.beginPath()
    c.moveTo(x + start * slope, y + start)
    c.lineTo(x + (shoreY - y) * slope, shoreY)
    c.lineTo(x + (shoreY - y) * (slope + width), shoreY)
    c.lineTo(x + start * (slope + width), y + start)
    c.fill()
  }
  lamp(c, x, y, 37, color, 0.55, 0.54)
}

// Feathered ice clouds with tapered barbs that follow the wind.
function feathers(c: Brush, random: Random, color: string) {
  c.lineCap = 'round'
  c.strokeStyle = color
  for (let k = 0; k < 12; k++) {
    const x = random() * 365 - 65,
      y = random() * 77 + 7
    const span = random() * 115 + 45
    const lift = 7 + random() * 24
    for (let i = 0; i < 38; i++) {
      const a = random(),
        u = x + a * span,
        v = y + lift * (1 - a) ** 2 + random() * 3
      const tail = span * (0.14 + 0.25 * random())
      c.lineWidth = 0.16 + random() * 1.05
      c.globalAlpha = 0.06 + random() * 0.17
      c.beginPath()
      c.moveTo(u, v)
      c.bezierCurveTo(u + tail * 0.4, v - 4, u + tail * 0.65, v - 9, u + tail, v - 7 - random() * 6)
      c.stroke()
    }
  }
}

function pillar(
  c: Brush,
  x: number,
  y: number,
  height: number,
  width: number,
  color: string,
  random: Random,
) {
  const g = c.createLinearGradient(x, y - height, x, y + height * 0.44)
  g.addColorStop(0, color + '00')
  g.addColorStop(0.56, color + '88')
  g.addColorStop(0.7, '#fffcef')
  g.addColorStop(1, color + '00')
  c.fillStyle = g
  c.globalCompositeOperation = 'screen'
  for (let i = 0; i < 54; i++) {
    c.globalAlpha = 0.04 + random() * 0.13
    const size = width * (1 - i / 55)
    c.fillRect(x - size, y - height * random(), 2 * size, height * 1.38)
  }
  lamp(c, x, y, width * 3, color, 0.6)
}

function bolt(c: Brush, seed: number, strength: number) {
  c.save()
  c.globalAlpha = strength
  const start = 56 + ((seed * 31) % 100)
  lamp(c, start, 26, 63, '#af9aff', 0.53, 0.65)
  c.strokeStyle = '#e0d9ff'
  c.lineJoin = 'round'
  c.shadowColor = '#afa4ff'
  c.shadowBlur = 6
  for (let branch = 0; branch < 4; branch++) {
    c.beginPath()
    c.lineWidth = branch ? 0.26 : 0.62
    let x = start,
      y = 26
    c.moveTo(x, y)
    for (let i = 0; i < 26 - branch * 3; i++) {
      const fork = branch > 0 && i >= branch * 4
      x += Math.sin((i + seed + (fork ? branch : 0)) * 19.87) * 6 + (fork ? (branch % 2 ? -3 : 3) : -0.8)
      y += 2.4 + Math.sin(i * 5.1)
      c.lineTo(x, y)
    }
    c.stroke()
  }
  c.restore()
}

export function skyEffects(c: Brush, route: CityRoute, random: Random, still: boolean) {
  const { period, weather, seed } = route
  const night = period === 'night'
  const [x, y] = route.sun ?? [96, 52]
  const tone = night ? '#b9d6ff' : period === 'day' ? '#fffce5' : '#ffbe87'
  c.save()
  switch (weather) {
    case 'rainbow':
      spectrum(c, 145 + (seed % 4) * 10, 161, 132, false, night)
      break
    case 'halo':
      spectrum(c, x, y, 33, true, night)
      break
    case 'rays':
      shafts(c, x, y, tone, random)
      break
    case 'cirrus':
      feathers(c, random, tone)
      break
    case 'pillars':
      if (!night) pillar(c, x, y, 81, 6, tone, random)
      else
        for (let i = 0; i < 21; i++) {
          const color = ['#76baff', '#ffc67b', '#ff8e9f', '#96d9ff'][i % 4]
          pillar(
            c,
            i * 14 + random() * 9,
            93 + random() * 32,
            37 + random() * 79,
            1.4 + random() * 2.6,
            color,
            random,
          )
        }
      break
    case 'storm':
      lamp(c, 56 + ((seed * 31) % 100), 26, 83, '#a280ff', 0.38, 0.64)
      if (still) bolt(c, seed, 0.9)
      break
    case 'galaxy':
      if (night) {
        for (let i = 0; i < 1440; i++) {
          const y = random() * 125
          const x = i < 640 ? random() * 340 : 55 + y * 1.32 + (random() + random() - 1) * 67
          const size = 0.16 + random() ** 4 * 0.57
          c.fillStyle = ['#f2fbff', '#fff1b4', '#b2dbff'][i % 3]
          c.globalAlpha = (1 - y / 139) * (0.37 + random() * 0.63)
          c.fillRect(x, y, size, size)
          if (i % 53 === 0) lamp(c, x, y, 3.4, '#accbff', 0.92)
        }
      }
      break
  }
  c.restore()
}

// Return whether there is anything for the moving skyline mask to occlude.
// Distant lightning uses a short local glow, never a whole-frame flash.
export function distantWeather(c: Brush, route: CityRoute, t: number) {
  if (route.weather === 'storm') {
    const cycle = t / 10 + route.seed * 0.33
    const phase = (cycle % 1) * 8
    if (phase >= 1) return false
    bolt(c, route.seed + Math.floor(cycle), Math.sin(phase * Math.PI) ** 2 * 0.82)
    return true
  }
  if (route.weather === 'galaxy' && route.period === 'night') {
    const phase = (t % 16) / 1.55
    if (phase >= 1) return false
    const x = 178 - phase * 114,
      y = 6 + phase * 63
    c.save()
    c.globalAlpha = Math.sin(phase * Math.PI)
    const g = c.createLinearGradient(x, y, x + 42, y - 23)
    g.addColorStop(0, '#f5fbff')
    g.addColorStop(1, '#7ca3ff00')
    c.strokeStyle = g
    c.lineWidth = 0.48
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + 42, y - 23)
    c.stroke()
    lamp(c, x, y, 3, '#8cb9ff')
    c.restore()
    return true
  }
  return false
}
