import { centerX, shoreY, type Light, type CityRoute } from './cityRoutes'
import { drawWaterfront, drawClouds, type Waterfront } from './landmarks'
import { skyEffects } from './skyEffects'
import { lamp } from './nightTrain'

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
// Zenith, upper sky, lower sky, horizon, cloud shadow and sunlit edges.
const colors: Record<Light, number[]> = {
  dusk: [0x112581, 0x407eee, 0x997ad6, 0xff9657, 0x172b73, 0xff8587],
  blue: [0x020821, 0x0d2152, 0x204678, 0x5798bd, 0x0d1a40, 0x5677b5],
  jade: [0x044257, 0x0b99ab, 0x6ce8d8, 0xffebb2, 0x30617b, 0xf5ffff],
  rose: [0x242469, 0x7c5fb2, 0xef7790, 0xffcd88, 0x513576, 0xffb177],
  violet: [0x070e34, 0x382975, 0x903ea2, 0xff8d7e, 0x281944, 0xfb74ac],
  mist: [0x3c779c, 0x7caac4, 0x9ccad3, 0xffefbe, 0x527892, 0xffffff],
  noon: [0x06498e, 0x008fe6, 0x6fd2ff, 0xffeed2, 0x78a6d6, 0xfffced],
  gold: [0x18225a, 0x795299, 0xf8796c, 0xffdd7b, 0x653366, 0xffc068],
  morning: [0x407dba, 0x81bfec, 0xf6c0a4, 0xffefbc, 0x606b9d, 0xffdfbc],
  midnight: [0x020921, 0x122252, 0x3e4484, 0xa06895, 0x131c40, 0x615a9a],
}
const sat = (n: number) => Math.max(0, Math.min(1, n))
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
// Local weather shifts the sky towards a cooler or warmer palette. The
// city's own sunrise and sunset colours remain visible through this tint.
function skyTone({ weather, day, light }: CityRoute) {
  switch (weather) {
    case 'rain':
      return day
        ? [0x354f6c, 0x698aa2, 0x97b1c2, 0xb3ced7, 0x1c3658, 0xacbfd0]
        : [0x040d1c, 0x112741, 0x24455e, 0x466177, 0x040e21, 0x466085]
    case 'mist':
      return day
        ? [0x588bab, 0xa2bfd0, 0xe8e1d2, 0xffefd2, 0x8195a2, 0xe1f0f5]
        : [0x152744, 0x475577, 0x7c8ba3, 0xb8c2cb, 0x152c46, 0x8ca7ba]
    case 'snow':
      return day
        ? [0x627f9e, 0xb3c9d9, 0xd5e6ef, 0xfff6f2, 0x7392ae, 0xf5fdff]
        : [0x182744, 0x405e80, 0x7596b5, 0xb2c6dc, 0x344566, 0xb6cfec]
    case 'squall':
      return day
        ? [0x0b3045, 0x296076, 0x5895a0, 0xafd5cf, 0x062439, 0x8abfc7]
        : [0x041823, 0x0a2c35, 0x16525d, 0x448a91, 0x011b2c, 0x409797]
    case 'storm':
      return day
        ? [0x1f1c4b, 0x54427d, 0x7c6b9a, 0xffc7a8, 0x241e4d, 0xc9bbe8]
        : [0x070920, 0x22184c, 0x483475, 0xa770a1, 0x0b082a, 0xa283dc]
    case 'cirrus':
      return day
        ? [0x004579, 0x00a2cd, 0x83e4f3, 0xfff0c6, 0x47869d, 0xf6fffd]
        : [0x030f30, 0x10375a, 0x336a89, 0x7cbbcf, 0x103752, 0x91c7e2]
    case 'galaxy':
      return day
        ? [0x092482, 0x145dd4, 0x5dbaff, 0xfffbdc, 0x50a2f1, 0xf2faff]
        : [0x05031d, 0x16144c, 0x382567, 0xac6d96, 0x101535, 0x6559b9]
    case 'pillars':
      return day
        ? [0x43619a, 0x92acc9, 0xffc5b8, 0xffde78, 0x455485, 0xeec3ac]
        : [0x081839, 0x1b2759, 0x533b76, 0xc48590, 0x1e1e5d, 0x7560a1]
    default:
      return colors[light]
  }
}
// A seeded cloud field, evaluated only when the camera or location changes.
// Closer to the horizon the apparent depth of each cloud bank contracts.
function atmosphere(c: Brush, route: CityRoute) {
  const { light, seed, day: bright, weather, period } = route
  const overcast = weather === 'rain' || weather === 'squall' || weather === 'storm'
  const stars = weather === 'galaxy' && period === 'night'
  const fish = weather === 'mackerel'
  const tone = skyTone(route)
  const density = {
    clear: 1,
    mist: 0.32,
    rain: 1,
    snow: 0.49,
    storm: 1,
    squall: 1,
    rainbow: 0.64,
    halo: 0.28,
    cirrus: 0.12,
    pillars: 0.21,
    rays: 1,
    galaxy: 0.045,
    mackerel: 1,
  }[weather ?? 'clear']
  const random = rng(1001 * seed)
  const noise = Float32Array.from({ length: 65536 }, random)
  function sample(x: number, y: number) {
    const xi = Math.floor(x),
      yi = Math.floor(y),
      u = x - xi,
      v = y - yi
    const i = xi & 255,
      j = (xi + 1) & 255,
      a = (yi & 255) * 256,
      b = ((yi + 1) & 255) * 256
    return lerp(lerp(noise[a + i], noise[a + j], u), lerp(noise[b + i], noise[b + j], u), v)
  }
  function cloud(x: number, y: number) {
    return (
      sample(x, y) * 0.48 +
      sample(x * 2.3, y * 2.4) * 0.25 +
      sample(x * 4.7, y * 4.2) * 0.15 +
      sample(x * 10.1, y * 9.3) * 0.08 +
      sample(x * 24, y * 21) * 0.04
    )
  }
  const sky = document.createElement('canvas')
  const small = c.canvas.width < 600
  const w = (sky.width = small ? 360 : 864),
    h = (sky.height = small ? 113 : 270)
  const b = sky.getContext('2d')!
  const pixels = b.createImageData(w, h)
  const weight = weather === 'mist' ? 0.72 : period === 'dawn' || period === 'dusk' ? 0.62 : 0.9
  const palette = colors[light].map((v, i) => {
    const change = tone[i]
    return [16, 8, 0].map((shift) => lerp((v >> shift) & 255, (change >> shift) & 255, weight))
  })
  const cloudBase = overcast ? 0.31 : 0.49
  for (let y = 0; y < h; y++) {
    const height = y / h
    const opacity = (1 - height ** 7) * density
    const row = height * 3,
      i = Math.floor(row)
    const base = palette[i].map((col, k) => lerp(col, palette[i + 1][k], row - i))
    const depth = height * 6 + height ** 4 * 12
    for (let x = 0; x < w; x++) {
      const a = x / w
      const u = (a - 0.4) * (6 + 8 * height ** 3) + seed * 2
      const v = depth + sample(u * 0.76, depth * 0.5) * 0.85
      let value = cloud(u, v)
      if (fish) {
        // Stagger the cloudlets along curved, foreshortened rows.
        const detail = sample(u * 14, v * 11) - 0.5
        const band = height * 11 + height ** 3 * 9 + Math.cos(a * 7) * 0.7 + value * 1.85 + detail * 0.22
        const patch =
          a * (23 + height * 28) + Math.floor(band) * 0.45 + sample(u * 2, v) * 0.7 + detail * 0.36
        const distance = Math.hypot(patch - Math.floor(patch) - 0.5, (band - Math.floor(band) - 0.5) * 1.15)
        // Wind shear merges adjacent puffs and opens up gaps between banks.
        value = 0.34 + value * 0.91 + sample(u * 1.8, v * 3) * 0.29 + detail * 0.17 - distance * 0.94
      }
      const intensity = sat((value - cloudBase) * 3.4) * opacity
      const band = stars
        ? sat(1 - Math.abs(a * 480 - 55 - height * 199 + (value - 0.5) * 118) / 58) ** 2 * (1 - height)
        : 0
      const rim = sat(1.5 + height * 0.5 - value * 2.3 + sample(u * 6, v * 6) * 0.38)
      const highlight = overcast
        ? 0.16 + rim * 0.28
        : bright
          ? 0.56 + 0.43 * rim
          : fish
            ? 0.3 + rim * 0.57
            : rim * height ** 1.22
      const grain = random() * 4 - 2
      for (let k = 0; k < 3; k++) {
        const shade = lerp(palette[4][k] * (0.66 + 0.42 * height), palette[5][k], highlight)
        pixels.data[(y * w + x) * 4 + k] =
          lerp(base[k], shade, intensity) + grain + band * (k === 2 ? 169 : k === 0 ? 121 : 87) * value
      }
      pixels.data[(y * w + x) * 4 + 3] = 255
    }
  }
  b.putImageData(pixels, 0, 0)
  c.drawImage(sky, 0, 0, 480, shoreY + 1)
  if (period === 'night' && weather === 'clear')
    for (let i = 0; i < 140; i++) {
      const x = random() * 480,
        y = random() * 83
      c.fillStyle = i % 5 ? '#e5f5ff9c' : '#ffdaab'
      c.fillRect(x, y, 0.15 + random() * 0.33, 0.28)
      if (i % 15 === 0) lamp(c, x, y, 1.85, '#b7e2ff', 0.6)
    }
}

// The rain is drawn in the outdoor aperture, behind the parapet and roof.
// These two depths use different fall speeds, lengths and wind shear.
export function precipitation(c: Brush, route: CityRoute, t: number) {
  const { weather, seed } = route
  if (weather === 'snow') {
    c.fillStyle = '#f5fdff'
    for (let layer = 0; layer < 3; layer++) {
      const rand = rng(seed * 701 + layer)
      c.beginPath()
      for (let i = 0; i < 285 - layer * 95; i++) {
        const y = ((rand() * 255 + t * (9 + layer * 9 + rand() * 12)) % 255) - 3
        const x = rand() * 415 - 88 + y * 0.23 + Math.sin(t * 0.77 + i) * (layer + 1) * 2.3
        const r = (0.23 + rand() * 0.27) * (1 + layer * 0.64)
        c.moveTo(x + r, y)
        c.arc(x, y, r, 0, Math.PI * 2)
      }
      c.fill()
    }
    return
  }
  if (weather !== 'rain' && weather !== 'squall' && weather !== 'rainbow') return
  const squall = weather === 'squall'
  const count = squall ? 2.2 : weather === 'rainbow' ? 0.18 : 1
  const breeze = (seed % 2 ? 1 : -1) * (squall ? 0.52 + Math.sin(t * 1.9) * 0.08 : 0.08 + (seed % 4) * 0.025)
  for (let depth = 0; depth < 2; depth++) {
    const random = rng(411 * route.seed + depth)
    c.strokeStyle = route.day ? (depth ? '#edfbff8c' : '#e1f5ff50') : depth ? '#bddcff84' : '#b7dfff4d'
    c.lineWidth = depth ? 0.33 : 0.22
    c.beginPath()
    for (let i = 0; i < count * (depth ? 135 : 300); i++) {
      const speed = ((depth ? 148 : 84) + random() * 52) * (squall ? 1.48 : 1)
      const y = ((random() * 270 + t * speed) % 270) - 9
      const x = random() * (squall ? 580 : 380) - (squall ? 145 : 42) + y * breeze
      const size = speed * (depth ? 0.041 : 0.025)
      c.moveTo(x, y)
      c.lineTo(x + size * breeze, y + size)
    }
    c.stroke()
  }
}

export function drawHarbor(c: Brush, city: string, route: CityRoute, art: Waterfront, still = false) {
  const { seed, day, period, weather } = route
  const r = rng(seed * 219 + 38)
  const moon = period === 'night'
  atmosphere(c, route)
  const overcast = weather === 'rain' || weather === 'storm' || weather === 'squall'
  if (!overcast && weather !== 'rainbow' && route.sun) {
    const [x, y] = route.sun
    c.save()
    c.globalAlpha = weather === 'mist' ? 0.36 : weather === 'snow' ? 0.14 : 1
    lamp(c, x, y, moon ? 42 : 85, moon ? '#afcfff' : day ? '#fff1c5' : '#ff945c', moon ? 0.48 : 0.9)
    c.beginPath()
    c.arc(x, y, moon ? 5.1 : 7.4, 0, Math.PI * 2)
    c.fillStyle = moon ? '#e0efff' : '#fffbe6'
    c.fill()
    c.restore()
  }
  drawClouds(c, art.clouds, route)
  skyEffects(c, route, rng(seed * 9371), still)
  if (['xuzhou', 'hangzhou', 'wuxi', 'chongqing', 'changsha', 'nanning', 'xian'].includes(city)) {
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
    const mist = weather === 'mist' || weather === 'snow'
    const tone = day ? (mist ? '#d6e6eb' : '#798ea8') : mist ? '#8ca6c8' : '#26436b'
    const horizon = c.createLinearGradient(0, 12, 0, shoreY)
    horizon.addColorStop(0, tone + '00')
    horizon.addColorStop(0.55, tone + (mist ? '5a' : '27'))
    horizon.addColorStop(1, tone + (mist ? 'cf' : '54'))
    c.fillStyle = horizon
    c.fillRect(0, 0, 480, shoreY)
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
  c.fillStyle = gradient(c, 0, shoreY, 0, 260, day ? '#3ea5be' : '#322660', '#0d223e')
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
