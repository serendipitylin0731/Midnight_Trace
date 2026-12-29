import type { CityRoute } from './cityRoutes'
type Brush = CanvasRenderingContext2D
export function path(c: Brush, fill: string | CanvasGradient, ...coords: number[]) {
  c.fillStyle = fill
  c.beginPath()
  for (let i = 0; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1])
  c.closePath()
  c.fill()
}
function paint(c: Brush, x: number, y: number, colors: string[]) {
  const g = c.createLinearGradient(0, 0, x, y)
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  return g
}
export function lamp(c: Brush, x: number, y: number, r: number, tint: string, alpha = 1, scale = 1) {
  if (alpha <= 0) return
  c.save()
  c.globalAlpha *= alpha
  c.translate(x, y)
  c.scale(1, scale)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r)
  g.addColorStop(0, '#fff')
  g.addColorStop(0.08, tint)
  g.addColorStop(0.31, tint + '75')
  g.addColorStop(1, tint + '00')
  c.globalCompositeOperation = 'lighter'
  c.fillStyle = g
  c.fillRect(-r, -r, 2 * r, 2 * r)
  c.restore()
}

// Build a curved cab once per train. The wheel contact and body are projected
// separately so the windshield stays in perspective when approaching the platform.
export function makeCab(band: string) {
  const bitmap = document.createElement('canvas')
  bitmap.width = 420
  bitmap.height = 528
  const c = bitmap.getContext('2d')!
  c.scale(4, 4)
  c.translate(2, 1)
  function fill(d: string, tint: string | CanvasGradient) {
    c.fillStyle = tint
    c.fill(new Path2D(d))
  }
  function panel(x: number, y: number, w: number, h: number, r: number, ink: string) {
    c.fillStyle = ink
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fill()
  }
  panel(9, 106, 82, 23, 5, '#101528')
  panel(34, 119, 32, 10, 3, '#364866')
  fill(
    'M6 102L1 85Q-1 60 5 24Q8 1 32 1H68Q92 1 95 24Q101 61 99 85L94 102L88 117H12Z',
    paint(c, 100, 0, ['#648198', '#f8ffff', '#b1cee0', '#94b3cc', '#586e94', '#354566', '#91bebf']),
  )
  fill('M3 95L0 65 6 22Q9 3 33 3H68Q91 4 94 22L100 65 97 95 78 116H22Z', band)
  fill(
    'M2 73Q1 38 7 22Q13 5 33 5H67Q87 5 93 22Q99 38 98 73L73 100H27Z',
    paint(c, 15, 94, ['#142140', '#050c1c', '#284060', '#0c1833', '#060e20']),
  )
  fill(
    'M8 65L12 25Q14 19 23 18H77Q86 19 88 25L92 65 63 83H37Z',
    paint(c, 0, 80, ['#67adcd', '#164671', '#142144', '#020d24']),
  )
  fill('M9 56L12 25Q14 18 23 18H67L38 62Z', '#789dca42')
  fill('M25 18H37L26 61 18 60Z M70 18H76L56 70H53Z M79 18H83L64 69H59Z', '#b4faff23')
  fill('M6 55L21 62 34 82H68L81 62 94 55 95 72 69 99H31L5 71Z', '#060b1b99')
  // Canopy ribs reflected in the upper half of the windshield.
  fill('M13 34Q32 20 59 23L85 30 87 35 59 25Q34 21 13 38Z', '#101a356b')
  fill('M11 41L23 31 59 26 81 34 57 29 31 31Z', '#9beaff40')
  fill('M10 53L35 36 46 35 81 41 79 43 46 37 36 38Z', '#0e254e67')
  fill('M17 45L27 37 31 36 23 42Z M50 27L61 28L70 32L61 30Z M18 27L21 20H23L21 24Z', '#a4e5ff77')
  fill('M14 58H31L34 61H65L67 58H85L65 76H37Z', '#0b1126c0')
  panel(42, 63, 17, 2, 0.8, '#23314c')
  panel(27, 9, 46, 7, 1, '#011426')
  c.fillStyle = '#fff691'
  c.textAlign = 'center'
  c.font = 'bold 5px sans-serif'
  c.fillText('01    EXPRESS', 50, 14)
  for (let i = 0; i < 2; i++) {
    c.save()
    if (i) {
      c.translate(100, 0)
      c.scale(-1, 1)
    }
    fill('M4 70L23 81 32 98 13 94 6 88Z', '#122037')
    fill('M6 74L22 83 27 93 14 90 8 86Z', '#ffce83')
    fill('M7 76L21 84 23 89 10 84Z', '#fffff3')
    fill('M7 96L29 102H50V115H15Z', paint(c, 24, 0, ['#6d9cbe', '#d6eaf8', '#63809b']))
    fill('M6 20Q11 1 39 4L18 7Q9 11 6 20Z', '#f6f8ff')
    fill('M7 92L10 96 31 102 31 104 14 101Z M15 110H31V112H16Z', '#2d3c5a')
    fill('M5 76L12 87 24 92 12 90 5 85Z', '#ffffff85')
    fill('M1 68L3 34 5 35 3 71Z', '#89dafa99')
    panel(18, 53, 5, 8, 1, '#15213a')
    for (let j = 0; j < 3; j++) panel(13 + j * 2.8, 116, 1.1, 7, 0.5, '#394465')
    panel(23, 118, 8, 2, 0.5, '#796551')
    panel(23, 118, 5, 1, 0.5, '#ffd390')
    fill('M35 72L29 71 18 43 19 43Z', '#061224')
    c.restore()
  }
  panel(34, 104, 32, 17, 2, '#151929')
  panel(42, 111, 16, 8, 2, '#6b7891')
  panel(45, 113, 10, 4, 1, '#12192b')
  fill('M44 88H50L54 86 50 93 42 96 46 92Z M52 94L58 87 56 94Z', '#a6ffed')
  return bitmap
}

// The painted inbound cab is already at the far platform. Match its projected
// size when taking over. Distance to the camera is measured along that track.
// Sampling the same 3D cross-section at each door makes their spacing contract
// toward the city-specific vanishing point, including while the train brakes.
export function drawTrain(c: Brush, route: CityRoute, t: number, cab: HTMLCanvasElement) {
  const [vx, vy, top, drop] = route.rail
  const h = top + drop
  const phase = t % 24
  if (phase > 18) return
  const z = phase < 5 ? 1.53 + 0.039 * (5 - phase) ** 2 : phase < 8 ? 1.53 : 1.53 - 0.264 * (phase - 8) ** 2
  const last = z + 6 * 4.25
  const dx = 84,
    cut = dx / vx
  if (last <= cut) return
  const x = (d: number) => vx - dx / d,
    y = (d: number, u: number) => vy + (u * h - top) / d
  const front = Math.max(z, cut),
    far = x(last),
    near = x(front)
  c.save()
  c.globalAlpha *= Math.min(1, phase / 0.52, (last - cut) * 0.48)
  const quad = (d: number, e: number, u: number, v: number, col: string | CanvasGradient) => {
    d = Math.max(d, front)
    e = Math.min(e, last)
    if (e <= d) return
    path(c, col, x(d), y(d, u), x(e), y(e, u), x(e), y(e, v), x(d), y(d, v))
  }
  const shell = c.createLinearGradient(0, vy - top, 0, vy + drop)
  ;['#6e8ab9', '#243963', '#4d74a5', '#aac0dd', '#647fa3', '#233451'].forEach((v, i) =>
    shell.addColorStop(i / 5, v),
  )
  const row = (a: number, b: number, color: string | CanvasGradient) => quad(front, last, a, b, color)
  row(0.96, 1.035, '#05071ba1')
  row(0.06, 1.02, '#10182a')
  row(0.93, 0.95, '#445577')
  row(0.97, 0.98, '#293a5c')
  row(0.05, 0.93, shell)
  row(0.064, 0.077, '#cfebff')
  row(0.08, 0.133, '#172244')
  row(0.16, 0.61, '#14213c')
  row(0.65, 0.73, route.band)
  row(0.741, 0.749, '#effdff')
  row(0.134, 0.145, '#c6e2f5')
  row(0.617, 0.627, '#364764')
  row(0.75, 0.768, '#52749a')
  row(0.815, 0.83, '#acdbff63')
  row(0.88, 0.9, '#394873')
  row(0.9, 0.91, '#bde3ff')
  const win = c.createLinearGradient(near, vy, far, vy)
  win.addColorStop(0, '#ffc589')
  win.addColorStop(0.43, '#fff6bc')
  win.addColorStop(1, '#96afd6')
  for (let car = 0; car < 6; car++) {
    const d = z + car * 4.25
    if (d + 4.25 < cut) continue
    quad(d + 4.13, d + 4.25, 0.07, 0.965, '#0a1228')
    quad(d + 4.1, d + 4.13, 0.07, 0.95, '#e6fcff')
    // Glints and ventilation strips on the side of each car.
    for (let k = 0; k < 3; k++) quad(d + 0.76, d + 1.13, 0.09 + k * 0.01, 0.096 + k * 0.01, '#85afcd')
    for (let j = 0; j < 8; j++) {
      const a = d + 0.16 + j * 0.478,
        b = a + 0.431
      if (b < front) continue
      if (j % 4 === 0) {
        quad(a - 0.04, b + 0.02, 0.135, 0.902, '#293757')
        quad(a, b, 0.143, 0.905, '#6882a6')
        quad(a, b, 0.65, 0.73, route.band)
        quad(a + 0.213, a + 0.226, 0.147, 0.902, '#102340')
      }
      quad(a + 0.002, b - 0.016, 0.19, 0.565, win)
      quad(a + 0.005, b - 0.016, 0.23, 0.247, '#fffeeb')
      quad(a + 0.015, b - 0.04, 0.48, 0.52, '#c28653')
      quad(a + 0.015, b - 0.04, 0.52, 0.565, '#52495f')
      quad(a + 0.01, b - 0.023, 0.28, 0.287, '#af8147')
      quad(a + 0.01, b - 0.022, 0.19, 0.204, '#fff8be')
      quad(a + 0.08, a + 0.09, 0.21, 0.52, '#6c6477')
      if (j % 4 === 0) quad(a + 0.18, a + 0.246, 0.19, 0.59, '#263b59')
      else {
        quad(a + 0.31, a + 0.318, 0.19, 0.55, '#4f4e5c')
        quad(a + 0.32, a + 0.36, 0.19, 0.55, '#ffffff52')
        if (a > front && x(b) - x(a) > 3.8) {
          const mid = a + 0.19
          const w = Math.min((x(b) - x(a)) * 0.17, (0.039 * h) / mid)
          const height = h / mid
          if ((car + j) % 3 !== 0) {
            c.fillStyle = '#231e32d9'
            c.beginPath()
            c.ellipse(x(mid), y(mid, 0.413), w, 0.052 * height, -0.06, 0, Math.PI * 2)
            c.fill()
            c.beginPath()
            c.ellipse(x(mid), y(mid, 0.563), w * 2.42, 0.111 * height, 0, Math.PI, Math.PI * 2)
            c.fill()
          }
          path(
            c,
            '#ffffff52',
            x(a + 0.205),
            y(a + 0.205, 0.2),
            x(a + 0.27),
            y(a + 0.27, 0.2),
            x(a + 0.125),
            y(a + 0.125, 0.548),
            x(a + 0.06),
            y(a + 0.06, 0.548),
          )
        }
      }
    }
  }
  c.globalCompositeOperation = 'screen'
  const sheen = c.createLinearGradient(near, vy, far, vy)
  sheen.addColorStop(0, '#35519299')
  sheen.addColorStop(0.3, '#19205355')
  sheen.addColorStop(1, '#778bc5ac')
  row(0.06, 0.92, sheen)
  lamp(c, vx * 0.2, vy + drop * 0.86, vx * 0.83, '#ffae6b', 0.32, 0.41)
  c.globalCompositeOperation = 'source-over'
  if (z > cut) {
    const w = (0.745 * h) / z,
      b = h / z
    path(
      c,
      '#3f5481',
      x(z) - w * 0.53,
      y(z, 0.06),
      x(z) + w * 0.04,
      y(z, 0.06),
      x(z) + w * 0.06,
      y(z, 0.86),
      x(z),
      y(z, 0.97),
      x(z) - w * 0.37,
      y(z, 1),
    )
    c.save()
    c.translate(x(z) - w * 0.446, y(z, 1.019))
    c.scale(w, b * 0.106)
    const shade = c.createRadialGradient(0, 0, 0.05, 0, 0, 0.64)
    shade.addColorStop(0, '#020512ef')
    shade.addColorStop(0.7, '#03061ab1')
    shade.addColorStop(1, '#03061a00')
    c.fillStyle = shade
    c.fillRect(-0.65, -0.65, 1.3, 1.3)
    c.restore()
    c.drawImage(cab, x(z) - w * 0.918, y(z, 0.022), w, b)
    lamp(c, x(z) - w * 0.68, y(z, 0.195), b * 0.16, '#91d9ff', 0.36, 0.084)
    for (const dx of [0.083, 0.754]) {
      const px = x(z) - w * dx
      lamp(c, px, y(z, 0.683), 0.21 * b, '#ffb358', 0.86)
      lamp(c, px, y(z, 0.683), 0.54 * b, '#ffe39b', 0.62, 0.023)
      lamp(c, px, y(z, 1.15), 0.084 * b, '#ffa052', 0.63, 2.55)
    }
  }
  c.restore()
}
