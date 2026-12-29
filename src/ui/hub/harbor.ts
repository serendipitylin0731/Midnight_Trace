import { centerX, shoreY, type Light, type CityRoute } from './cityRoutes'
import { drawWaterfront, drawClouds, type Waterfront } from './landmarks'
import { lamp, path } from './nightTrain'

type Brush = CanvasRenderingContext2D
type Random = () => number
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
function line(
  c: Brush,
  color: string | CanvasGradient,
  w: number,
  x: number,
  y: number,
  u: number,
  v: number,
) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  c.lineWidth = w
  c.strokeStyle = color
  c.stroke()
}
// Zenith, upper sky, lower sky, horizon, cloud shadow and sunlit edges.
const colors: Record<Light, number[]> = {
  dusk: [0x112581, 0x407eee, 0x997ad6, 0xff9657, 0x172b73, 0xff8587],
  blue: [0x040e32, 0x17428e, 0x438ace, 0xaed9f0, 0x2c3969, 0xb39ae9],
  jade: [0x044257, 0x0b99ab, 0x6ce8d8, 0xffebb2, 0x30617b, 0xf5ffff],
  rose: [0x242469, 0x7c5fb2, 0xef7790, 0xffcd88, 0x513576, 0xffb177],
  violet: [0x070e34, 0x382975, 0x903ea2, 0xff8d7e, 0x281944, 0xfb74ac],
  mist: [0x3c779c, 0x7caac4, 0x9ccad3, 0xffefbe, 0x527892, 0xffffff],
  noon: [0x06498e, 0x008fe6, 0x6fd2ff, 0xffeed2, 0x78a6d6, 0xfffced],
  gold: [0x18225a, 0x795299, 0xf8796c, 0xffdd7b, 0x653366, 0xffc068],
  marine: [0x0a7fba, 0x13bce0, 0x085a93, 0x193162, 0x094281, 0x9effff],
}
const sat = (n: number) => Math.max(0, Math.min(1, n))
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
// A seeded cloud field, evaluated only when the camera or location changes.
// Closer to the horizon the apparent depth of each cloud bank contracts.
function atmosphere(c: Brush, light: Light, seed: number) {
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
  const w = (sky.width = 864),
    h = (sky.height = 270)
  const b = sky.getContext('2d')!
  const pixels = b.createImageData(w, h)
  const palette = colors[light].map((v) => [v >> 16, (v >> 8) & 255, v & 255])
  const bright = ['mist', 'noon', 'jade'].includes(light)
  for (let y = 0; y < h; y++) {
    const height = y / h
    const row = height * 3,
      i = Math.floor(row)
    const base = palette[i].map((col, k) => lerp(col, palette[i + 1][k], row - i))
    const depth = height * 6 + height ** 4 * 12
    for (let x = 0; x < w; x++) {
      const a = x / w
      const u = (a - 0.4) * (6 + 8 * height ** 3) + seed * 2
      const v = depth + sample(u * 0.76, depth * 0.5) * 0.85
      const value = cloud(u, v)
      const intensity = sat((value - 0.44) * 3.4) * (1 - height ** 7)
      const rim = sat(1.5 + height * 0.5 - value * 2.3 + sample(u * 6, v * 6) * 0.38)
      const highlight = bright ? 0.56 + 0.43 * rim : rim * height ** 1.22
      const grain = random() * 4 - 2
      for (let k = 0; k < 3; k++) {
        const shade = lerp(palette[4][k] * (0.66 + 0.42 * height), palette[5][k], highlight)
        pixels.data[(y * w + x) * 4 + k] = lerp(base[k], shade, intensity) + grain
      }
      pixels.data[(y * w + x) * 4 + 3] = 255
    }
  }
  b.putImageData(pixels, 0, 0)
  c.drawImage(sky, 0, 0, 480, shoreY + 1)
  if (!bright)
    for (let i = 0; i < 140; i++) {
      const x = random() * 480,
        y = random() * 83
      c.fillStyle = i % 5 ? '#e5f5ff9c' : '#ffdaab'
      c.fillRect(x, y, 0.15 + random() * 0.33, 0.28)
      if (i % 15 === 0) lamp(c, x, y, 1.85, '#b7e2ff', 0.6)
    }
}

function themeSky(c: Brush, theme: string, random: Random) {
  if (theme === 'tide') {
    lamp(c, 178, 0, 137, '#91fffc', 0.75)
    const rays = gradient(c, 0, 0, 0, 121, '#c4ffff90', '#68f6ff00')
    for (let i = 0; i < 33; i++) {
      const x = 38 + random() * 224,
        w = random() * 9
      path(c, rays, x, 0, x + w, 0, x + w + (x - 174) * 0.53, 125, x + (x - 174) * 0.53, 125)
    }
    for (const [x, y, r] of [
      [158, 66, 1.09],
      [46, 52, 0.52],
      [112, 94, 0.32],
    ]) {
      c.save()
      c.translate(x, y)
      c.scale(r, r)
      c.rotate(-0.23)
      const whale = new Path2D(
        'M-66 -1 Q-80 2 -92 -8 Q-80 -8 -71 -6 Q-76 -13 -76 -20 Q-67 -14 -64 -6 Q-39 5 -7 -10 Q1 -17 4 -16 L2 -12 Q36 -19 53 -10 Q66 -3 58 3 Q33 19 3 11 Q-28 5 -49 2 Z',
      )
      c.fillStyle = gradient(c, 0, -13, 0, 14, '#3288ad', '#063661', '#071a42', '#5799b1')
      c.fill(whale)
      c.strokeStyle = '#99fafa90'
      c.lineWidth = 0.6
      c.stroke(whale)
      c.fillStyle = '#052947'
      c.fill(new Path2D('M21 7Q2 18 -26 20Q-5 15 5 5Z'))
      c.restore()
    }
    for (let i = 0; i < 40; i++) {
      const x = random() * 245,
        y = 78 + random() * 30
      path(c, '#082847ac', x, y, x + 1.6, y + 1, x + 3.9, y, x + 2, y - 0.5)
    }
  } else if (theme === 'petal') {
    function branch(x: number, y: number, a: number, n: number) {
      const u = x + Math.cos(a) * n * 6,
        v = y + Math.sin(a) * n * 4
      line(c, '#371f38', n * 0.63, x, y, u, v)
      if (n > 1) {
        branch(u, v, a - random() * 0.7, n - 1)
        branch(u, v, a + random() * 0.82, n - 1)
      }
      if (n < 4)
        for (let i = 0; i < 80; i++) {
          const p = random() * 6.28,
            r = random() * 13
          c.fillStyle = ['#96406b', '#ef83ac', '#ffadc9', '#fff6e2'][
            Math.floor(random() * 2) + Number(Math.sin(p) < 0) + (i % 5 === 0 ? 1 : 0)
          ]
          c.beginPath()
          c.ellipse(u + r * Math.cos(p), v + r * 0.6 * Math.sin(p), 1.8 * random() + 0.3, 0.85, p, 0, 6.29)
          c.fill()
        }
    }
    branch(-5, 12, 0.44, 7)
    branch(98, -9, 0.19, 5)
    branch(302, 25, 2.97, 4)
  }
}

export function drawHarbor(c: Brush, city: string, route: CityRoute, theme: string, art: Waterfront) {
  const { seed, day, light } = route
  const r = rng(seed * 219 + 38)
  atmosphere(c, theme === 'tide' ? 'marine' : theme === 'petal' ? 'rose' : light, seed)
  if (theme === 'concourse' && route.sun) {
    const [x, y] = route.sun
    lamp(c, x, y, 98, day ? '#fef4cf' : '#ff8a45', 0.9)
    c.beginPath()
    c.arc(x, y, 8, 0, Math.PI * 2)
    c.fillStyle = '#fffbe6'
    c.fill()
    lamp(c, x, y, 39, '#ffcd7e', 0.67)
  }
  if (city === 'suzhou') {
    c.fillStyle = '#fffff5'
    c.beginPath()
    c.arc(134, 38, 9, 0, Math.PI * 2)
    c.fill()
    lamp(c, 134, 38, 42, '#d5f1ff', 0.6)
  }
  drawClouds(c, art.clouds, route)
  themeSky(c, theme, r)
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
  for (let i = 0; i < 1640; i++) {
    const x = r() * centerX,
      y = r() * (centerX - x) * 0.37
    c.fillStyle = ['#9cbbff75', '#fff0bc80', '#0721438c', '#1716409c'][i % 4]
    c.fillRect(x, shoreY + y, r() * (1 + y * 0.11), 0.15 + r() * 0.25)
  }
}
