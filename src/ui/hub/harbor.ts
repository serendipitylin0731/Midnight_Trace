import { centerX, landmarkX, pearlX, shoreY, type Light, type CityRoute } from './cityRoutes'
import { drawLandmark } from './landmarks'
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
  dusk: [0x0b1847, 0x244cc9, 0xb663bc, 0xff9465, 0x172b73, 0xff8f79],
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

// All facades meet the opposite shore. Recessed walls, window bays and
// different roof profiles give each band of the skyline its own depth.
function tower(
  c: Brush,
  r: Random,
  x: number,
  bottom: number,
  w: number,
  h: number,
  day: boolean,
  accent: string,
) {
  const y = bottom - h
  const lit = day ? '#b2d5df' : '#466398'
  const wall = day ? '#336788' : '#182449'
  const dark = day ? '#1c4a6d' : '#080f2a'
  const split = w * (0.32 + r() * 0.36)
  const g = gradient(c, x, y, x + w, y, wall, lit, wall)
  c.fillStyle = g
  c.fillRect(x, y, w, h)
  c.fillStyle = gradient(c, x + split, y, x + w, y, wall, dark)
  c.fillRect(x + split, y, w - split, h)
  const strip = r() > 0.6
  const step = Math.max(1.45, Math.min(3, w / 6))
  for (let j = 0; j < h - 1; j += step) {
    c.fillStyle = '#040b244f'
    c.fillRect(x, y + j, w, 0.5)
    const size = strip ? w * 0.4 : 1.12
    for (let u = 0.54; u < w - 0.94; u += size + 0.62) {
      const v = r()
      if (v < 0.64) continue
      c.fillStyle = v > 0.92 ? '#ffe3a8' : v > 0.81 ? '#90e9ff9e' : '#d5dbfb77'
      c.fillRect(x + u, y + j + 0.5, Math.min(w - u - 0.38, size), step * 0.41)
    }
  }
  line(c, '#fed4caac', 0.4, x, y, x, bottom)
  line(c, '#b9eaffb3', 0.26, x + split, y, x + split, bottom)
  if (h > 33) {
    const details = Math.floor(r() * 5)
    if (details === 0) path(c, wall, x, y, x + w * 0.77, y - w * 0.52, x + w, y)
    if (details === 1) {
      line(c, wall, 0.62, x + split, y, x + split, y - 8)
      lamp(c, x + split, y - 8, 1.7, '#ff554d', 1)
    }
    if (details === 2 || details === 3) {
      c.fillStyle = dark
      c.fillRect(x + 1, y - 2, w - 2, 2)
      line(c, accent, 0.78, x + 1, y - 2, x + w - 1, y - 2)
      lamp(c, x + split, y - 2, w * 0.62, accent, 0.55, 0.3)
    }
    if (details > 2) line(c, accent, 0.49, x + w - 0.84, y, x + w - 0.84, bottom)
  }
}
function pearl(c: Brush) {
  c.save()
  c.translate(pearlX, shoreY)
  for (const k of [-1, 1]) {
    line(c, '#452a59', 3.1, k * 4, -40, k * 13, 0)
    line(c, '#ffa183', 0.8, k * 4 - 1, -40, k * 13 - 1, 0)
  }
  const spire = gradient(c, -3, 0, 3, 0, '#ffc0ad', '#bf3e63', '#651b4b', '#301839')
  c.fillStyle = spire
  c.fillRect(-3.8, -90, 7.6, 89)
  for (const x of [-3, 0, 3]) {
    line(c, '#ff7465', 0.48, x, -90, x, -8)
    line(c, '#feecc7', 0.22, x - 0.5, -74, x - 0.5, -42)
  }
  c.fillRect(-1.2, -115, 2.4, 36)
  line(c, '#302352', 0.78, 0, -111, 0, -127)
  for (let i = 0; i < 8; i++)
    line(c, i % 2 ? '#ff939a' : '#fffad1', 0.42, -1, -101 - i * 2.44, 1, -101 - i * 2.44)
  for (const [y, r] of [
    [-35, 12],
    [-80, 8.5],
    [-103, 3.2],
    [-17, 2.5],
    [-54, 2.15],
    [-63, 1.88],
  ]) {
    const g = c.createRadialGradient(-r * 0.47, y - r * 0.42, 0, 0, y, r)
    g.addColorStop(0, '#ffddcc')
    g.addColorStop(0.32, '#f05278')
    g.addColorStop(0.83, '#952256')
    g.addColorStop(1, '#300e3e')
    c.fillStyle = g
    c.beginPath()
    c.arc(0, y, r, 0, Math.PI * 2)
    c.fill()
    for (let j = -r * 0.8; j < r * 0.9; j += 1.5) {
      const w = Math.sqrt(r * r - j * j)
      for (let i = -w + 0.6; i < w; i += 1.53) {
        c.fillStyle = (i - j) % 4 > 1 ? '#ffdfda' : '#f69bc4a3'
        c.fillRect(i, y + j, 0.51, 0.43)
      }
    }
    for (const d of [-0.27, 0.29]) {
      c.fillStyle = '#281842'
      c.fillRect(-r, y + r * d, r * 2, r * 0.18)
      for (let i = -r + 0.3; i < r; i += 1.33) {
        c.fillStyle = '#faeae3'
        c.fillRect(i, y + r * d + 0.16, 0.73, r * 0.1)
      }
      line(c, '#ff8084', 0.42, -r, y + r * d, r, y + r * d)
    }
    lamp(c, -r * 0.54, y - r * 0.5, r * 1.55, '#ff7498', 0.44)
  }
  lamp(c, 0, -127, 2, '#ff6251')
  c.restore()
  // The twisting glass tower and the trapezoidal opening of the financial centre.
  c.save()
  c.translate(196, shoreY)
  const surface = new Path2D('M-12 0Q-4 -56 -6 -103Q-4 -108 5 -106Q14 -65 12 0Z')
  c.fillStyle = gradient(c, -12, 0, 12, 0, '#1a295c', '#468ee3', '#2652ac', '#172458', '#5071bb')
  c.fill(surface)
  c.clip(surface)
  for (let j = 0; j < 104; j += 1.4) {
    const w = 7 + j * 0.04
    const x = 3 + 2 * Math.sin(j * 0.044)
    line(c, '#071b4187', 0.64, -w, j - 105, 13, j - 105)
    line(c, j % 7 < 3 ? '#86f1ff' : '#80beff', 0.4, x, j - 105, x + w / 2, j - 105)
    line(c, '#ffdcad', 0.41, -w, j - 105, 1 - w, j - 105)
  }
  c.fillStyle = '#bff9ff'
  c.fillRect(-7, -102, 16, 4)
  c.restore()
  lamp(c, 196, 49, 10, '#69e6ff', 0.8, 0.42)
  c.save()
  c.translate(222, shoreY)
  const prism = new Path2D('M-10 0L-7 -84L7 -82L10 0ZM-5 -81L-2 -69H3L5 -79Z')
  c.fillStyle = gradient(c, -10, 0, 9, 0, '#1c2a69', '#429de8', '#192962')
  c.fill(prism, 'evenodd')
  c.strokeStyle = '#81ecff'
  c.lineWidth = 0.61
  c.stroke(prism)
  for (let i = -67; i < -5; i += 1.9) line(c, i % 5 > -2 ? '#ffe2ab' : '#162456', 0.5, -6, i, 6, i)
  c.restore()
}

export function drawHarbor(c: Brush, city: string, route: CityRoute, theme: string) {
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
  const neon = ['#9edcff', '#ffc775', route.band, '#c487ff']
  for (let layer = 0; layer < 3; layer++) {
    for (let x = -2; x < 480;) {
      const w = (4 + r() * 9) * (0.7 + layer * 0.32)
      const space = Math.abs(x - landmarkX)
      const max = (city === 'shanghai' ? 50 : 38) * (0.71 + 0.63 * r()) * (space < 53 ? 0.47 : 1)
      const h = Math.max(4, (max * r() + 11) * (layer === 2 ? 0.66 : 1))
      if (layer === 0) {
        c.fillStyle = day ? '#6998ab' : '#55588a'
        c.fillRect(x, shoreY - h, w, h)
      } else tower(c, r, x, shoreY, w, h, day, neon[Math.floor(r() * 4)])
      x += w - 0.3
    }
    c.fillStyle = gradient(c, 0, 64, 0, shoreY, '#ffffff00', day ? '#d9edff57' : '#e9a4d954')
    c.fillRect(0, 64, 480, shoreY - 64)
  }
  if (city === 'shanghai') {
    // Tiered spire and windows of the third riverside office tower.
    for (let n = 0; n < 7; n++) {
      const a = 10 - n
      tower(c, r, 177 - a, shoreY - n * 8, 2 * a, 9, false, '#ffbb73')
      line(c, '#ffe0a4', 0.64, 177 - a, shoreY - n * 8 - 9, 177 + a, shoreY - n * 8 - 9)
    }
    line(c, '#ffdfb4', 1.3, 177, 95, 177, 85)
    lamp(c, 177, 85, 6, '#ffac63', 0.8)
    pearl(c)
  } else {
    c.save()
    c.translate(landmarkX, shoreY)
    drawLandmark(c, city, day)
    c.restore()
  }
  for (let x = -1; x < 480;) {
    const dist = Math.abs(x - landmarkX)
    const w = 7 + r() * 12,
      h = dist < 56 ? 2 + r() * 4 : 7 + r() ** 2 * 39
    tower(c, r, x, shoreY, w, h, day, neon[Math.floor(r() * 4)])
    x += w - 1
  }
  if (route.bridge) {
    for (const x of [25, 126]) {
      path(c, '#1f244b', x - 2, shoreY, x - 0.5, 105, x + 0.4, 105, x + 2, shoreY)
      for (let i = -46; i <= 46; i += 3.5) line(c, '#ffac74aa', 0.27, x, 106 + Math.abs(i) * 0.05, x + i, 139)
      lamp(c, x, 105, 2.6, '#ff5c61')
    }
    c.fillStyle = '#292138'
    c.fillRect(0, 139, 176, 3)
    c.fillStyle = '#ffc596'
    c.fillRect(0, 139, 176, 0.54)
  }
  c.fillStyle = day ? '#285774' : '#101032'
  c.fillRect(0, shoreY - 2, 480, 3)
  for (let i = 0; i < 165; i++) {
    const x = r() * 480
    c.fillStyle = i % 4 ? '#ffcd86' : '#94dfff'
    c.fillRect(x, shoreY - 2, r() * 4, 0.61)
    if (i % 3 === 0) lamp(c, x, shoreY - 2, 4.7, '#ffac5e', 0.89, 0.63)
  }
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
