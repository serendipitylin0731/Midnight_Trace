import type { Performance } from '../skinSeries'
import { step, turn, type Brush, type Lid, type Point } from './paint'

type Eye = {
  aperture: string
  clip?: Path2D
  iris: [x: number, y: number, width: number, height: number, tilt: number]
  upper: [Point, Point]
  lower: [Point, Point]
}
// The white of each eye is a fixed socket in the head's local frame.
// The two control pairs describe the upper lash at rest and when shut.
const sockets: Record<Performance, Eye[]> = {
  origami: [
    {
      aperture: 'M549 232 C562 233 584 238 591 251 Q588 255 583 254 Q561 250 549 232',
      iris: [575.2, 244.3, 9.5, 11.1, 0.38],
      upper: [
        [555, 232],
        [586, 228],
      ],
      lower: [
        [547, 242],
        [575, 262],
      ],
    },
    {
      aperture: 'M624.5 269 Q639 263 650 271 Q643 280.5 640 279 Q632 275 624.5 269',
      iris: [638.6, 271.4, 7, 8.3, 0.37],
      upper: [
        [633, 266],
        [646, 259],
      ],
      lower: [
        [637, 278],
        [643, 289],
      ],
    },
  ],
  orrery: [
    {
      aperture: 'M507 306 Q520 289 543 299 Q534 306 514 314 Q508 314 507 306',
      iris: [518.6, 303.3, 7.6, 9.5, -0.31],
      upper: [
        [506, 297],
        [517, 284],
      ],
      lower: [
        [508, 324],
        [518, 314],
      ],
    },
    {
      aperture: 'M587 285 C586 270 594 261 629.5 265.6 C625 274 611 280 587 285',
      iris: [596.5, 274.1, 8.6, 10.3, -0.31],
      upper: [
        [591, 250],
        [628, 267],
      ],
      lower: [
        [607, 284],
        [635, 279],
      ],
    },
  ],
}
function spot(g: Brush, color: string | CanvasGradient, x: number, y: number, w: number, h = w) {
  g.fillStyle = color
  g.beginPath()
  g.ellipse(x, y, w, h, 0, 0, turn)
  g.fill()
}
function gaze(g: Brush, socket: Eye, green: boolean, dx: number, dy: number, gleam: number) {
  const [x, y, w, h, tilt] = socket.iris
  g.save()
  const path = (socket.clip ??= new Path2D(socket.aperture))
  g.clip(path)
  g.save()
  g.translate(x, y)
  g.rotate(tilt)
  const white = g.createLinearGradient(0, -h, 0, h)
  white.addColorStop(0, '#986361')
  white.addColorStop(0.37, '#fff0eb')
  white.addColorStop(1, '#fff7f2')
  g.fillStyle = white
  g.fillRect(-50, -25, 100, 50)
  g.translate(dx * w, dy * h)
  const iris = g.createLinearGradient(0, -h, 0, h)
  iris.addColorStop(0, '#130c17')
  iris.addColorStop(0.4, green ? '#00604e' : '#d41737')
  iris.addColorStop(1, green ? '#56e5ba' : '#ff6f6a')
  spot(g, green ? '#261413' : '#51131d', 0, 0, w, h)
  spot(g, iris, 0, 0.15, w * 0.86, h * 0.93)
  spot(g, '#1d0c17', 0, -h * 0.11, w * 0.36, h * 0.45)
  spot(g, '#ffffff55', -0.11 * w, 0.11 * h, 2.8 + 0.72 * gleam, 1.26 + 0.46 * gleam)
  spot(g, '#ffffff', -0.18 * w, 0.07 * h, 1.21 + 0.72 * gleam, 1.05 + 0.38 * gleam)
  spot(g, '#fffbea', 0.41 * w, -0.02 * h, 0.87)
  spot(g, green ? '#a1f9e3' : '#ffb2a9', 0.32 * w, 0.62 * h, 1, 0.77)
  g.restore()
  const shade = g.createLinearGradient(x, y - h * 0.96, x - Math.sin(tilt) * h, y + 0.6 * h)
  shade.addColorStop(0, '#1f0818dd')
  shade.addColorStop(0.6, '#32070800')
  shade.addColorStop(1, '#651b1604')
  g.fillStyle = shade
  g.fill(path)
  g.lineWidth = 2.5
  g.strokeStyle = '#40141b89'
  g.stroke(path)
  g.restore()
}
function closeEye(g: Brush, eye: Lid, socket: Eye, amount: number) {
  const { start: a, end: b, skin, outer } = eye
  const width = Math.min(1, Math.hypot(b[0] - a[0], b[1] - a[1]) / 69)
  const at = (i: number): Point => {
    const [x, y] = socket.upper[i],
      [u, v] = socket.lower[i]
    return [x + (u - x) * amount, y + (v - y) * amount]
  }
  const c = at(0),
    d = at(1)
  g.save()
  const center: Point = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5]
  const grad = g.createRadialGradient(...center, 0, ...center, width * 34)
  grad.addColorStop(0, skin[2])
  grad.addColorStop(0.62, skin[1])
  grad.addColorStop(1, skin[0])
  g.beginPath()
  g.moveTo(...a)
  const [[x, y], [u, v]] = socket.upper
  g.bezierCurveTo(x, y - 11 * width, u, v - 11 * width, ...b)
  g.bezierCurveTo(...d, ...c, ...a)
  g.fillStyle = grad
  g.globalAlpha *= step(amount / 0.24)
  g.fill()
  g.fillStyle = '#240f18'
  g.beginPath()
  g.moveTo(...a)
  g.bezierCurveTo(c[0], c[1] + 2 * width, d[0], d[1] + 2 * width, ...b)
  g.bezierCurveTo(d[0], d[1] - 5 * width, c[0], c[1] - 5 * width, ...a)
  g.fill()
  for (const f of [0.17, 0.25, 0.32]) {
    const p = outer === 'start' ? f : 1 - f,
      q = 1 - p
    const lash = (k: number) => a[k] * q ** 3 + 3 * c[k] * q * q * p + 3 * d[k] * q * p * p + b[k] * p ** 3
    const x = lash(0),
      y = lash(1),
      sign = outer === 'start' ? -1 : 1
    g.beginPath()
    g.moveTo(x, y)
    g.quadraticCurveTo(x + sign * 3, y, x + sign * 8 * width, y + (amount * 8 - 3) * width)
    g.quadraticCurveTo(x + sign * 3, y + width, x - sign * 3, y)
    g.fill()
  }
  g.restore()
}
// The lip pivots around two fixed corners. Leave the upper teeth in place,
// catching them and the tongue behind the lip as the smile closes.
function smile(g: Brush, crane: boolean, press: number) {
  if (press < 0.005) return
  g.save()
  g.globalAlpha *= step(press / 0.13)
  if (crane) g.transform(54 / 58, 21 / 58, -21 / 58, 54 / 58, 550, 309)
  else g.transform(-65 / 58, 22 / 58, 22 / 58, 65 / 58, 615.5, 333)
  const drop = (crane ? 28.2 : 25.8) - 18.7 * press
  const edge = () => {
    g.beginPath()
    g.moveTo(0, 0)
    g.bezierCurveTo(8, drop * 0.5, 20, drop + 1, 38, drop)
    g.bezierCurveTo(46, drop - 0.25, 49, drop * 0.29, 58, 0)
  }
  const skin = g.createLinearGradient(4, 8, 51, 27)
  skin.addColorStop(0, crane ? '#fcbd9f' : '#fcb7a0')
  skin.addColorStop(0.64, crane ? '#fdbd9e' : '#fab69e')
  skin.addColorStop(1, crane ? '#f2a98e' : '#faad96')
  edge()
  g.bezierCurveTo(52, 16, 55, 33, 39, 38)
  g.bezierCurveTo(24, 42, 7, 23, 0, 0)
  g.fillStyle = skin
  g.fill()
  g.beginPath()
  g.moveTo(52, 16)
  g.bezierCurveTo(52, 26, 49, 35, 39, 38)
  g.quadraticCurveTo(26, 41, 18, 32)
  g.lineWidth = 5
  g.save()
  g.globalAlpha *= 0.42
  g.strokeStyle = skin
  g.stroke()
  g.restore()
  const shadow = g.createRadialGradient(37, drop + 8, 1, 37, drop + 8, 12)
  shadow.addColorStop(0, '#b03d2c52')
  shadow.addColorStop(1, '#c0432600')
  spot(g, shadow, 37, drop + 8, 12, 11)
  const lip = g.createRadialGradient(39, drop + 2, 1, 35, drop + 1, 21)
  lip.addColorStop(0, crane ? '#ec7161' : '#eb5e60')
  lip.addColorStop(0.54, crane ? '#ef7862e8' : '#ed665dea')
  lip.addColorStop(1, '#ff776000')
  edge()
  g.bezierCurveTo(48, drop * 0.5, 50, drop + 9, 38, drop + 9)
  g.bezierCurveTo(21, drop + 10, 6, drop * 0.5, 0, 0)
  g.fillStyle = lip
  g.fill()
  g.lineWidth = 2.25
  g.strokeStyle = '#ee756838'
  g.stroke()
  edge()
  const rim = g.createLinearGradient(0, 0, 58, 0)
  rim.addColorStop(0, '#1e070a')
  rim.addColorStop(0.55, '#8a2f21')
  rim.addColorStop(1, '#2c0408')
  g.strokeStyle = rim
  g.lineWidth = 1.23
  g.stroke()
  if (press < 0.54) {
    g.save()
    g.globalAlpha *= step((0.54 - press) / 0.21)
    g.beginPath()
    g.moveTo(27, drop - 1.6)
    g.quadraticCurveTo(36, drop, 41, drop - 1.35)
    g.strokeStyle = '#ffe7d2ad'
    g.stroke()
    g.restore()
  }
  spot(g, '#fff5e3cc', 42, drop + 3.4, 1, 1.12)
  spot(g, '#fff6e89d', 34, drop + 2.7, 3.7, 0.63)
  g.restore()
}
export function expression(g: Brush, kind: Performance, t: number, show: number, eyes: Lid[]) {
  if (t === 0 && show > 4.5) return
  const cue = (at: number, duration: number) => step((show - at) / duration)
  const up = cue(0.46, 0.84) - cue(2.58, 1.22)
  const focus = cue(0.02, 0.32) - cue(0.46, 0.5)
  const green = kind === 'origami'
  const laugh = green
    ? (cue(1.32, 0.27) - cue(1.58, 0.28)) * 0.36 + (cue(1.97, 0.19) - cue(2.13, 0.21)) * 0.25
    : (cue(1.04, 0.54) - cue(1.62, 0.38)) * 0.51
  // Between actions she briefly looks up from the prop, then back to it.
  const glance = cue(6.08, 0.28) - cue(7.98, 0.39)
  const grin = (cue(6.19, 0.82) - cue(7.61, 1.29)) * 0.53
  smile(
    g,
    green,
    0.98 * (cue(0, 0.38) - cue(0.53, 0.46)) +
      laugh +
      (green ? 0.68 : 0.89) * (cue(2.44, 0.58) - cue(3.1, 0.93)) +
      grin,
  )
  const dx =
    (green ? 0.26 : -0.24) * up +
    0.045 * Math.sin(2.1 * t) +
    0.055 * Math.sin(t * 6.5) * up +
    (green ? -0.49 : 0.57) * glance
  const dy = (green ? -0.34 : -0.28) * up + 0.11 * focus + 0.034 * Math.sin(t * 2.2) - 0.08 * glance
  const beat = (u: number) => step((u + 0.09) / 0.09) * (1 - step((u - 0.03) / 0.12))
  const shut = Math.max(
    beat(show - 0.29),
    beat(show - (green ? 2.86 : 3.12)),
    beat(show - 6.12),
    beat(show - 6.45) * 0.78,
    beat(show - 10.81),
  )
  for (const [i, socket] of sockets[kind].entries()) {
    gaze(g, socket, green, dx, dy, up)
    if (shut > 0.01) closeEye(g, eyes[i], socket, shut)
  }
}
