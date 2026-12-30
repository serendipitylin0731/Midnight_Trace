import { Joint, type Acting } from './acting'
import { expression } from './expression'
import { pin } from './puppet'
import { glint, light, pendant, step, turn, type Brush, type Lid, type Point } from './paint'

const eyes: Lid[] = [
  {
    start: [493, 296],
    end: [545, 300],
    outer: 'start',
    skin: ['#b46558', '#e69077', '#ffc097'],
  },
  {
    start: [581, 285],
    end: [648, 255],
    outer: 'end',
    skin: ['#e99376', '#ffb092', '#ffc096'],
  },
]
const coat: Point[] = [
  [40, 1194],
  [82, 1211],
  [147, 1148],
  [199, 1117],
  [180, 1084],
  [104, 1098],
  [47, 1148],
  [39, 1184],
]
const chart: Point[] = [
  [269, 160],
  [362, 124],
  [415, 59],
  [488, 53],
  [551, 69],
  [650, 47],
  [777, 113],
  [752, 170],
]
type Spatial = [number, number, number]

function globe(g: Brush, x: number, y: number, r: number, colors: string[], angle?: number) {
  const globe = g.createRadialGradient(x - r * 0.36, y - r * 0.42, r * 0.04, x, y, r)
  colors.forEach((c, i) => globe.addColorStop(i / (colors.length - 1), c))
  g.beginPath()
  g.arc(x, y, r, 0, turn)
  g.fillStyle = globe
  g.fill()
  g.lineWidth = 1.75
  g.strokeStyle = '#4b2b26'
  g.stroke()
  if (angle !== undefined) {
    g.save()
    g.clip()
    g.translate(x, y)
    g.rotate(-0.35)
    g.strokeStyle = '#79f6ff8a'
    g.lineWidth = 1.16
    for (let i = 0; i < 6; i++) {
      const longitude = angle + (Math.PI * i) / 6
      g.beginPath()
      g.ellipse(
        0,
        0,
        Math.abs(r * Math.sin(longitude)),
        r,
        0,
        Math.PI / 2,
        Math.PI * 1.5,
        Math.cos(longitude) > 0,
      )
      g.stroke()
    }
    for (const j of [-0.63, -0.31, 0, 0.31, 0.63]) {
      const w = r * Math.sqrt(1 - j * j)
      g.beginPath()
      g.moveTo(-w, r * j)
      g.quadraticCurveTo(0, r * j + w * 0.24, w, r * j)
      g.stroke()
    }
    for (let k = 0; k < 14; k++) {
      const a = 2.39 * k + angle
      if (Math.cos(a) < 0) continue
      const u = Math.sin(k * 7.96) * 0.87
      const px = r * Math.sin(a) * Math.sqrt(1 - u * u)
      glint(g, px, r * u, 2.1 + (k % 4 === 0 ? 5 : 0))
    }
    g.restore()
  }
  glint(g, x - r * 0.42, y - r * 0.44, r * 0.32, '#fffdf4')
}
function dial(
  g: Brush,
  r: number,
  pitch: number,
  yaw: number,
  planet: number,
  front: boolean,
  style: number,
) {
  const c = Math.cos(pitch),
    s = Math.sin(pitch)
  const a = Math.cos(yaw),
    b = Math.sin(yaw)
  // Depth also controls the apparent width of each brass meridian. The
  // front and back halves are composited on opposite sides of the glass.
  const at = (v: number, radius = r): Spatial => {
    const x = radius * Math.cos(v),
      y = radius * Math.sin(v) * c,
      z = radius * Math.sin(v) * s
    const zoom = 780 / (780 - z)
    return [(x * a - y * b) * zoom, (x * b + y * a) * zoom, z]
  }
  const start = front === s >= 0 ? 0 : Math.PI
  const rim = g.createLinearGradient(-r, -r, r, r)
  for (const [k, c] of [
    '#794927',
    '#ffe5a0',
    '#c16a27',
    '#fff2a5',
    '#c77639',
    '#fff2a2',
    '#663326',
  ].entries())
    rim.addColorStop(k / 6, c)
  const segments = 42
  const band = (v: number, offset: number) => {
    const [x, y] = at(v, r + offset)
    return [x, y] as Point
  }
  const w = style === 0 ? 6.3 : style === 1 ? 4.4 : 2
  g.beginPath()
  for (let j = 0; j <= segments; j++) {
    const pt = band(start + (Math.PI * j) / segments, w)
    if (j === 0) g.moveTo(...pt)
    else g.lineTo(...pt)
  }
  for (let j = segments; j >= 0; j--) g.lineTo(...band(start + (Math.PI * j) / segments, -w))
  g.closePath()
  g.strokeStyle = '#51301c'
  g.lineWidth = 2.6
  g.stroke()
  g.fillStyle = rim
  g.fill()
  g.strokeStyle = '#ffe698'
  g.lineWidth = 0.8
  g.stroke()
  if (!style) {
    for (let j = 0; j < 36; j++) {
      const angle = start + (j * Math.PI) / 36
      g.beginPath()
      g.moveTo(...band(angle, w * 0.85))
      g.lineTo(...band(angle, j % 3 === 0 ? -w * 0.75 : -0.1))
      g.strokeStyle = '#844829'
      g.lineWidth = j % 3 === 0 ? 1.83 : 0.99
      g.stroke()
    }
  }
  const [px, py, z] = at(planet)
  if (z > 0 === front) {
    const colors =
      style === 1
        ? ['#fff7e1', '#ff9a7c', '#f24446', '#832455', '#f8a67e']
        : style === 2
          ? ['#ffffec', '#ffcb4a', '#b86416', '#ffe794']
          : ['#ffffff', '#9fe7ff', '#477cc9', '#3e2161', '#b8e8ff']
    const size = ([12, 14, 9][style] * 780) / (780 - z)
    light(g, px, py, size * 1.75, colors[1], 0.7)
    globe(g, px, py, size, colors)
  }
}

function mechanism(g: Brush, t: number, burst: number, angle: number, [tipX, tipY]: Point) {
  g.save()
  // The base rests above the pointer with room for a full orbital sweep.
  const y = tipY - 144 + 5 * Math.sin(2.56 * t) - 23 * burst
  const x = Math.max(113, tipX + 7 + 4 * Math.cos(1.53 * t) + 10 * burst)
  light(g, tipX, tipY, 72, '#ffc84e', 0.38 + burst * 0.32)
  light(g, x, y, 157, '#54bbff', 0.46 + burst * 0.15)
  g.beginPath()
  g.moveTo(tipX, tipY)
  g.quadraticCurveTo(tipX + 12 * burst, tipY - 19, x, y + 117)
  g.strokeStyle = '#ffe68a'
  g.lineWidth = 1.6 + burst * 1.7
  g.stroke()
  glint(g, tipX, tipY, 9 + burst * 7)
  g.translate(x, y)
  const time = t * 0.91
  const crank = 0.23 * Math.sin(t * 0.83)
  const rings = [
    [107 + 6 * burst, 0.31 + crank, -0.36, 1.68 + time * 0.43 + angle],
    [97 + 4 * burst, 1.16 + crank * 0.5, -0.38 + burst * 1.25, time * 1.33 + angle],
    [76 + 7 * burst, 1.28 - crank, 1.15 + 0.52 * Math.sin(t * 0.64) + angle, -time * 0.72 - angle],
  ] as const
  for (const front of [false, true]) {
    if (front) {
      g.beginPath()
      g.moveTo(-15, -83)
      g.lineTo(15, 83)
      g.lineWidth = 4.72
      g.strokeStyle = '#faaf42'
      g.stroke()
      globe(
        g,
        0,
        0,
        41 + 3 * burst,
        ['#f9ffff', '#3bbec9', '#14728c', '#193366', '#061d34', '#5cefea'],
        time * 0.81 + angle,
      )
      light(g, -16, -13, 31, '#68e4ff', 0.39)
    }
    for (const style of front ? [2, 1, 0] : [0, 1, 2]) {
      const [r, pitch, yaw, planet] = rings[style]
      dial(g, r, pitch, yaw, planet, front, style)
    }
  }
  for (let k = 0; k < 4; k++) {
    g.rotate(Math.PI / 2)
    g.fillStyle = '#ffd465'
    g.beginPath()
    g.moveTo(0, -129)
    g.lineTo(-6, -108)
    g.lineTo(0, -97)
    g.lineTo(6, -108)
    g.closePath()
    g.strokeStyle = '#592e18'
    g.lineWidth = 2
    g.stroke()
    g.fill()
    globe(g, 0, -108, 4.8, ['#fff7c4', '#f0982a', '#a24019'])
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 - time * 0.52
    const r = 134 + 6 * Math.cos(i + t)
    glint(g, Math.cos(a) * r, Math.sin(a) * r, 4 + 8 * Math.sin(3.4 * t + i))
  }
  g.restore()
}
function trace(g: Brush, stars: Point[], time: number, alpha: number) {
  if (alpha <= 0) return
  g.save()
  g.globalAlpha = alpha
  const count = stars.length - 1
  for (let j = 0; j <= count; j++) {
    const [x, y] = stars[j]
    const w = Math.min(1, time * count - j)
    if (w < 0) break
    if (j < count) {
      const [u, v] = stars[j + 1]
      const end: Point = [x + w * (u - x), y + w * (v - y)]
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(...end)
      g.strokeStyle = '#ffdf95'
      g.lineWidth = 1.84
      g.stroke()
      if (w < 1) {
        light(g, ...end, 33, '#ffbc39', 0.74)
        glint(g, ...end, 19)
      }
    }
    light(g, x, y, 19, '#ffae35', 0.64)
    glint(g, x, y, 9 + 4 * Math.cos(16 * time - j))
  }
  g.restore()
}
function comet(g: Brush, u: number, dx: number, dy: number) {
  if (u <= 0 || u >= 1) return
  g.save()
  g.globalAlpha = Math.sin(Math.PI * u)
  const x = dx - 285 * u,
    y = dy + 288 * u
  const tail = g.createLinearGradient(x, y, x + 129, y - 110)
  tail.addColorStop(0, '#fff2c7')
  tail.addColorStop(0.32, '#7ce3ff')
  tail.addColorStop(1, '#7ce3ff00')
  g.beginPath()
  g.moveTo(x, y)
  g.quadraticCurveTo(x + 54, y - 74, x + 129, y - 110)
  g.quadraticCurveTo(x + 59, y - 66, x, y)
  g.fillStyle = tail
  g.fill()
  light(g, x, y, 46, '#6ccfff', 0.9)
  glint(g, x, y, 15)
  g.restore()
}
export function orrery(g: Brush, t: number, show: number, actor: Acting) {
  const { lift: burst, angle } = actor.prop
  // A full turn is continuous as the automatic performance loops.
  mechanism(g, t, burst, angle, pin(actor, 144, 367))
  trace(
    g,
    chart.map(([x, y]) => pin(actor, x, y)),
    step((show - 0.37) / 1.46),
    burst,
  )
  trace(
    g,
    coat.map(([x, y]) => pin(actor, x, y)),
    step((show - 1.12) / 1.75),
    burst,
  )
  comet(g, (show - 1.35) / 1.14, 367, 75)
  comet(g, (show - 1.78) / 0.94, 320, 42)
  comet(g, (show - 2.03) / 1, 871, 646)
  for (const [i, [x, y]] of (
    [
      [698, 518],
      [974, 360],
      [891, 706],
      [526, 946],
      [575, 580],
      [169, 1085],
    ] as Point[]
  ).entries()) {
    const k = Math.max(0, Math.sin(2.95 * t + i * 3.4)) ** 7
    const [px, py] = pin(actor, x, y)
    light(g, px, py, 42 + burst * 25, '#ffbd42', 0.5 * k + 0.41 * burst)
    glint(g, px, py, 15 * k + burst * 10)
  }
  g.save()
  actor.attach(g, Joint.Head, 40)
  pendant(g, [698, 348], t, burst, '#127987')
  expression(g, 'orrery', t, show, eyes)
  g.restore()
}
