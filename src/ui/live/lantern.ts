import { blink, glint, light, pendant, step, turn, type Brush, type Lid, type Point } from './paint'

const eyes: Lid[] = [
  {
    start: [532, 219],
    end: [599, 252],
    top: [582, 223],
    closed: [561, 265],
    skin: ['#ec9d79', '#f4aa82', '#ffc49a'],
    outer: 'start',
  },
  {
    start: [624, 269],
    end: [660, 266],
    top: [648, 249],
    closed: [637, 297],
    skin: ['#b56754', '#da8369', '#f7a979'],
    outer: 'end',
  },
]
type Vertex = [number, number, number]
// A folded sheet in perspective. Rotate two pleats on each side about the
// same spine, then sort the faces after turning the whole bird towards camera.
function goldCrane(g: Brush, x: number, y: number, t: number, lift: number, bank: number) {
  const beat = t * 4.7 + 0.28 * Math.sin(t * 4.7) + 3 * lift
  const yaw = -0.62 + bank * 0.38 + Math.sin(t * 1.5) * 0.14
  const tilt = -0.1 - 0.11 * Math.sin(beat) + 0.14 * bank
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const ct = Math.cos(tilt),
    st = Math.sin(tilt)
  const point = (u: number, v: number, w = 0): Vertex => {
    const rx = c * u + s * w,
      z = -s * u + c * w
    const f = ((1 - lift * 0.19) * 490) / (490 - z)
    return [x + (rx * ct - v * st) * f, y + (rx * st + v * ct - 0.16 * z) * f, z]
  }
  const front = point(-44, 6),
    back = point(44, 5),
    peak = point(-3, -32),
    keel = point(0, 29)
  const neck = point(-86, -69),
    fold = point(-66, -57),
    beak = point(-114, -41),
    tail = point(120, -53)
  const faces: [Vertex, Vertex, Vertex, number, number][] = []
  const plane = (a: Vertex, b: Vertex, c: Vertex, base: number) => {
    const u = b[0] - a[0],
      v = b[1] - a[1],
      w = b[2] - a[2]
    const l = c[0] - a[0],
      m = c[1] - a[1],
      n = c[2] - a[2]
    const nx = v * n - w * m,
      ny = w * l - u * n,
      nz = u * m - v * l
    const illumination = Math.abs(-nx * 0.33 - ny * 0.72 + nz * 0.6) / (Math.hypot(nx, ny, nz) || 1)
    faces.push([a, b, c, Math.min(96, base + 24 * illumination), (a[2] + b[2] + c[2]) / 3])
  }
  for (const d of [-1, 1]) {
    const joint = point(-10, 2, 15 * d),
      hip = point(31, 9, 10 * d)
    plane(front, peak, joint, 53)
    plane(front, neck, joint, 53)
    plane(fold, neck, joint, 69)
    plane(neck, beak, fold, 45)
    plane(back, tail, hip, 68)
    plane(tail, peak, hip, 51)
    plane(peak, hip, joint, 64)
    plane(keel, hip, joint, 38)
    plane(keel, front, joint, 53)
    plane(keel, back, hip, 47)
    const angle = 0.64 + Math.sin(beat) * 0.57 + 0.12 * lift
    const wing = (u: number, h: number, r: number) =>
      point(u, h - r * Math.sin(angle), d * (11 + r * Math.cos(angle)))
    const tip = wing(43, -9, 113)
    const edge = wing(9, -17, 58)
    const ridge = wing(21, -12, 52)
    const crease = wing(19, 7, 26)
    plane(joint, tip, edge, 67)
    plane(edge, tip, ridge, 72)
    plane(joint, ridge, edge, 46)
    plane(joint, crease, ridge, 55)
    plane(crease, tip, ridge, 68)
    plane(crease, tip, hip, 43)
    plane(crease, hip, joint, 60)
  }
  g.save()
  g.lineJoin = 'round'
  for (const [a, b, c, lum] of faces.sort((a, b) => a[4] - b[4])) {
    g.beginPath()
    g.moveTo(a[0], a[1])
    g.lineTo(b[0], b[1])
    g.lineTo(c[0], c[1])
    g.closePath()
    g.strokeStyle = 'rgba(114,43,8,.86)'
    g.lineWidth = 3.1
    g.stroke()
    const foil = g.createLinearGradient(a[0], a[1], c[0], c[1])
    foil.addColorStop(0, 'hsl(27 94% ' + (lum - 16) + '%)')
    foil.addColorStop(0.75, 'hsl(45 98% ' + lum + '%)')
    foil.addColorStop(1, 'hsl(37 98% ' + (lum - 8) + '%)')
    g.fillStyle = foil
    g.fill()
    g.lineWidth = 1.1
    g.strokeStyle = '#fff5a7'
    g.stroke()
  }
  glint(g, peak[0], peak[1], 6 + 8 * Math.max(0, Math.sin(beat)))
  glint(g, tail[0], tail[1], 10)
  g.restore()
}
function fireworks(g: Brush, x: number, y: number, t: number, r: number) {
  if (t < 0 || t > 1) return
  g.save()
  g.lineCap = 'round'
  g.lineWidth = 2.7
  const travel = (k: number) => (1 - Math.exp(-3 * k)) * r
  const tail = travel(Math.max(0, t - 0.1))
  for (let k = 0; k < 33; k++) {
    const a = (turn * k) / 33,
      w = 0.76 + 0.21 * Math.cos(7 * k)
    const dx = Math.cos(a) * w,
      dy = Math.sin(a) * w
    const u = x + dx * travel(t),
      v = y + dy * travel(t) + t * t * 56
    g.globalAlpha = (1 - step(t)) * (k % 2 ? 0.69 : 0.96)
    g.beginPath()
    g.moveTo(x + dx * tail, y + dy * tail + Math.max(0, t - 0.1) ** 2 * 56)
    g.lineTo(u, v)
    g.strokeStyle = k % 2 ? '#ffc459' : '#fff1bc'
    g.stroke()
    glint(g, u, v, 7 + 4 * Math.sin(k))
  }
  g.restore()
}
const inlay: Point[] = [
  [426, 144],
  [458, 121],
  [447, 277],
  [401, 566],
  [459, 617],
  [218, 701],
  [482, 465],
  [561, 849],
  [663, 878],
  [533, 1002],
  [167, 1241],
  [854, 754],
  [877, 916],
  [251, 531],
]
// Tapered ribbons are anchored to the hairpin. Cross sections twist in a
// travelling wave, lit on the face and dark on the silk lining.
function streamer(g: Brush, t: number, gust: number) {
  const steps = 38
  const phase = t * 2.26
  const side = (u: number, d: number): Point => {
    const a = phase - 7 * u
    const wave = Math.sin(a)
    const wind = (30 + gust * 31) * u * u
    const h = (5 + 4 * u) * Math.sin(1.14 + a + 1.4 * u)
    const x = 415 - 382 * u - 11 * Math.sin(9 * u) + u * u * 18 * wave
    const y = 157 + 310 * u - 156 * u * u - 42 * Math.sin(7.1 * u) * u + wind * wave
    return [x + d * h * (1 - u), y + d * h * u]
  }
  g.save()
  for (let k = 0; k < steps; k++) {
    const u = k / steps,
      v = (k + 1) / steps
    const lum = Math.sin(1.14 + phase - 5.6 * u)
    const a = side(u, 1),
      b = side(v, 1),
      c = side(v, -1),
      e = side(u, -1)
    g.beginPath()
    g.moveTo(...a)
    g.lineTo(...b)
    g.lineTo(...c)
    g.lineTo(...e)
    g.closePath()
    g.fillStyle = 'hsl(179 75% ' + (27 + lum * 13) + '%)'
    g.fill()
    g.lineWidth = 1.2
    g.strokeStyle = g.fillStyle
    g.stroke()
    g.beginPath()
    g.moveTo(...a)
    g.lineTo(...b)
    g.moveTo(...c)
    g.lineTo(...e)
    g.strokeStyle = lum > 0 ? '#ffdb8e' : '#bc772b'
    g.lineWidth = 1.55
    g.stroke()
  }
  light(g, ...side(1, 0), 19, '#ffc76d', 0.44)
  glint(g, ...side(1, 0), 8)
  g.restore()
}
export function lantern(g: Brush, t: number, show: number) {
  const age = show / 3.85
  const lift = step(age * 2.6) * (1 - step((age - 0.52) / 0.48))
  const bank = lift * Math.sin(age * turn)
  const x = 866 + 9 * Math.sin(t * 1.64) - 49 * lift - 40 * bank
  const y = 318 + 13 * Math.cos(t * 2.36) - 164 * lift
  const shimmer = 0.5 + 0.5 * Math.sin(t * 2.15)
  light(g, x, y, 130, '#ffb641', 0.38 + shimmer * 0.13)
  light(g, 885, 420, 115, '#ffbb32', 0.31 * (1 - lift))
  for (let k = 0; k < 23; k++) {
    const a = (t * 0.31 + k * 0.547) % 1
    const u = 879 + (46 + a * 92) * Math.sin(k * 28.8 + t * 0.95)
    glint(g, u, 422 - a * (232 + 143 * lift), Math.sin(a * Math.PI) * (k % 3 ? 5 : 11), '#ffe795')
  }
  goldCrane(g, x, y, t, lift, bank)
  fireworks(g, 178, 461, (show - 0.68) / 1.65, 135)
  fireworks(g, 890, 195, (show - 1.16) / 1.56, 125)
  fireworks(g, 143, 824, (show - 1.85) / 1.52, 132)
  for (const [k, [u, v]] of inlay.entries()) {
    const pulse = Math.max(0, Math.cos(2.4 * t - k * 1.13)) ** 12
    light(g, u, v, 52, '#ffc25d', pulse * 0.46)
    glint(g, u, v, 19 * pulse)
  }
  // Warm light follows the creases in the wind-blown ribbon.
  g.save()
  g.beginPath()
  g.moveTo(415, 158)
  g.bezierCurveTo(358, 215, 341, 272, 267, 316)
  g.bezierCurveTo(191, 355, 118, 261, 25, 323)
  g.lineWidth = 2.7
  g.setLineDash([28, 431])
  g.lineDashOffset = -t * 120
  g.strokeStyle = '#ffe897'
  g.stroke()
  g.restore()
  streamer(g, t, lift)
  pendant(g, [420, 182], t, lift, '#ee293e')
  pendant(g, [448, 315], t + 0.24, lift, '#088378')
  blink(g, eyes, t, show)
}
