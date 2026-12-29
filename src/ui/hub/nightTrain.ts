import { stationRail, portalDepth as portal, type CityRoute } from './cityRoutes'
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

// One consist, one clock. Depth is measured along the rails, from the camera
// toward the tunnel. Leave the track completely unoccupied between services.
const bodyWidth = 138,
  side = 84,
  coach = 4.25,
  cars = 5,
  stop = 1.7
export const TRAIN_PERIOD = 32
const smooth = (u: number) => {
  const a = Math.max(0, Math.min(1, u))
  return a * a * (3 - 2 * a)
}
export function sampleTrain(t: number, vanishingX = stationRail[0]) {
  const time = ((t % TRAIN_PERIOD) + TRAIN_PERIOD) % TRAIN_PERIOD
  const departure = Math.max(0, time - 13)
  // Coast at line speed once the head car has left the station.
  const front =
    stop +
    10.2 * Math.max(0, 1 - time / 8) ** 2 -
    0.15 * Math.min(8, departure) ** 2 -
    2.4 * Math.max(0, departure - 8)
  const rear = front + cars * coach
  const phase =
    rear <= side / vanishingX ? 'clear' : time < 8 ? 'arriving' : time < 13 ? 'stopped' : 'departing'
  const doors = smooth((time - 8.45) / 0.94) * smooth((12.5 - time) / 0.94)
  return { phase, front, rear, doors }
}

// Front cap in a 138 × 188 cross section. Its right edge meets the coach
// at x=138 and carries the same coloured stripe at y=125…139.
export function makeCab(band: string, index = 1) {
  const bitmap = document.createElement('canvas')
  bitmap.width = bodyWidth * 4
  bitmap.height = 188 * 4
  const c = bitmap.getContext('2d')!
  c.scale(4, 4)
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
  // Axles, splash guards and undercarriage behind the nose.
  panel(9, 143, 120, 40, 5, '#090d1d')
  for (const x of [27, 95]) {
    panel(x, 167, 16, 21, 1.5, '#0a0c18')
    panel(x + 12, 171, 2, 16, 0.6, '#526583')
  }
  const outer = 'M0 119Q0 71 7 33Q13 1 43 1L96 1Q119 1 138 14V161L121 174H19Q0 158 0 119Z'
  fill(
    outer,
    paint(c, bodyWidth, 0, ['#213d65', '#6d90bb', '#f1f9fd', '#bcc3d4', '#768ca5', '#314467', '#7898ba']),
  )
  fill('M6 38Q9 2 44 0H95Q119 0 138 14L138 21Q121 6 98 6L39 7Q17 7 6 38Z', '#d8fcff')
  fill('M84 1H101Q121 2 138 14L119 8Z', '#94b7e8')
  fill('M2 113Q1 93 9 30Q13 5 42 4L94 4Q126 4 132 39L138 125V139L112 155H26L4 139Z', band)
  fill('M2 107L2 96L29 138H103L135 108L138 120L112 151H24Z', '#081e4c65')
  // Front mask and glazed cab. Different depths of reflection are painted
  // into the cached cap so passing light still reads at a distance.
  fill(
    'M4 108Q2 81 12 32Q17 8 41 8H94Q119 8 126 34Q135 78 133 109L109 144H29Z',
    paint(c, 17, 144, ['#39618e', '#050f26', '#152846', '#050d21', '#060a17']),
  )
  fill('M9 61Q13 19 34 13L102 12Q121 16 128 53L118 31L17 32Z', '#070e19')
  const glass = 'M10 94L16 43Q17 34 28 33H107Q118 34 120 43L127 94L101 123H36Z'
  fill(glass, paint(c, 6, 118, ['#6ed5e3', '#427bb5', '#274a79', '#0d1933', '#05132b']))
  c.save()
  c.clip(new Path2D(glass))
  for (let j = 0; j < 22; j++) {
    const x = 4 + 5.8 * j
    const y = 83 - 18 * Math.cos(6.14 * j) - 13 * Math.sin(4.49 * j)
    panel(x, y, 5.94, 80, 0, '#15274398')
    for (let k = 0; k < 4; k++)
      panel(x + 0.5, y + 1.3 + k * 1.75, 3 + (j % 2), 0.63, 0.1, (k + j) % 3 ? '#d1ebff43' : '#eebf7f69')
  }
  fill('M3 76Q44 19 130 63L126 57Q47 19 3 70Z M7 52Q53 6 127 44L125 37Q51 2 7 47Z', '#061b35aa')
  fill('M6 73Q48 19 128 61L129 62Q52 21 6 74Z M7 48Q54 4 127 40L128 42Q59 6 6 50Z', '#9bd7ff66')
  fill('M14 60L36 46L42 44L25 54Z M78 45L89 46L106 52L98 51Z M20 37L25 35L35 31L28 32Z', '#defcffdc')
  fill('M17 28L52 30 29 91 10 88Z M76 23L85 23 53 82 49 82Z M106 22L117 18 83 80 80 80Z', '#e1f9ff22')
  fill('M11 94L38 88H77L121 98L101 116H34Z', '#0a1124d9')
  panel(47, 91, 34, 2, 0.6, '#61809b')
  c.restore()
  panel(33, 14, 69, 14, 3, '#25344a')
  panel(34, 15, 67, 12, 2, '#090e19')
  c.textAlign = 'center'
  c.fillStyle = '#ffe188'
  c.font = 'bold 7.8px monospace'
  // World X points to the left on this platform. Keep LED lettering upright.
  c.save()
  c.translate(67.5, 23.9)
  c.scale(-1, 1)
  c.fillText(String(index).padStart(2, '0') + ' EXPRESS', 0, 0)
  c.restore()
  for (let n = 0; n < 2; n++) {
    c.save()
    if (n) {
      c.translate(136, 0)
      c.scale(-1, 1)
    }
    fill('M13 37Q17 7 42 8L41 9Q20 10 13 37Z M3 92L10 43 6 94Z', '#d8fcff')
    fill('M16 90L45 106L46 104L17 84Z', '#183051')
    // Stowed wiper, blade and pivot.
    fill('M49 103L45 104L25 68 26 66L34 80L34 81Z M18 56L42 97L43 97L19 56Z', '#070d1f')
    panel(43, 100, 7, 4, 1, '#1f3652')
    // Recessed twin lights, inlaid reflectors and the polished lower skirt.
    fill('M5 100L34 114 48 142L16 135 6 122Z', '#060e1e')
    fill('M8 104L32 116L42 136L17 131L10 121Z', '#7391a2')
    fill('M9 106L31 117L39 133L17 129L11 120Z', '#ffc468')
    fill('M10 108L29 118L33 125L15 119Z M17 122L34 128L36 131L19 127Z', '#fffde9')
    fill('M4 135L22 144L52 150H69V170H19Z', paint(c, 68, 0, ['#344568', '#b5d2ec', '#789dc2', '#8497b2']))
    fill('M9 141L51 150H69V152H54Z', '#e0f8ff')
    fill('M14 151L43 156L46 163L20 159Z M16 166H43V168H19Z', '#1d344f')
    fill('M17 153L41 157L44 160L19 157Z', '#54718a')
    for (let j = 0; j < 4; j++) panel(18 + j * 3.6, 171, 1.5, 8, 0.3, '#35486a')
    panel(33, 172, 9, 3, 1, '#765230')
    panel(33, 172, 7, 1.5, 0.5, '#ffe48e')
    c.restore()
  }
  // The silver skirt wraps around the corner into the side sill.
  fill('M126 150L138 143V176L126 183H120L134 166Z', '#0b1629')
  fill('M110 158L138 144V164L119 173L106 170Z', paint(c, 138, 0, ['#affbff', '#5983af', '#475d83']))
  fill('M114 169L138 163V165L114 171Z', '#b6d4ec')
  // Coupler, service hatch and the station's double chevron badge.
  panel(43, 147, 50, 32, 3, '#26374a')
  panel(45, 149, 46, 27, 2, '#0a1220')
  panel(52, 156, 32, 13, 1.4, '#364d6c')
  panel(54, 157, 28, 6, 1, '#73869f')
  panel(60, 160, 16, 7, 1, '#19263b')
  panel(63, 162, 10, 2.4, 0.5, '#030b18')
  fill('M57 126H64L69 131 59 137H53L63 131Z M68 126H75L80 131 70 137H64L74 131Z', '#b2faff')
  return bitmap
}

// The same depth function projects the cab, chassis, windows and door leaves.
// Clip geometry before projecting it. Behind the viewer a coach has negative
// depth and must never wrap around to the other side of the vanishing point.
export function drawTrain(c: Brush, route: CityRoute, t: number, cab: HTMLCanvasElement | null) {
  if (!cab) return
  const [vx, vy, top, drop] = route.rail
  const { front, rear, phase, doors } = sampleTrain(t, vx)
  if (phase === 'clear') return
  const h = top + drop
  const x = (d: number) => vx - side / d,
    y = (d: number, u: number) => vy + (u * h - top) / d
  const near = side / vx
  const a = Math.max(front, near),
    b = Math.min(rear, portal)
  c.save()
  if (front >= portal) {
    // Headlights are visible inside the tunnel before the cab emerges.
    c.beginPath()
    c.rect(vx - 250 / portal, vy - 137 / portal, 173 / portal, 206 / portal)
    c.clip()
    c.globalAlpha *= smooth((11.9 - front) / 2.9)
  }
  if (b > a) {
    const wall = c.createLinearGradient(0, y(a, 0), 0, y(a, 1))
    const tones = ['#526d90', '#ccdef2', '#486383', '#22334e', '#c4d4e8', '#53658a', '#142440']
    tones.forEach((v, i) => wall.addColorStop(i / (tones.length - 1), v))
    const interior = c.createLinearGradient(x(a), 0, x(b), 0)
    interior.addColorStop(0, '#eca06e')
    interior.addColorStop(0.32, '#ffe3a7')
    interior.addColorStop(1, '#bddcee')
    function quad(d: number, e: number, u: number, v: number, color: string | CanvasGradient) {
      d = Math.max(d, a)
      e = Math.min(e, b)
      if (e <= d) return
      path(c, color, x(d), y(d, u), x(e), y(e, u), x(e), y(e, v), x(d), y(d, v))
    }
    function stripe(d: number, e: number) {
      quad(d, e, 125 / 188, 139 / 188, route.band)
      quad(d, e, 0.746, 0.754, '#effbff')
    }
    function glass(d: number, e: number, attr: number, door = false) {
      const left = Math.max(a, d),
        right = Math.min(b, e)
      if (right <= left) return
      const span = x(right) - x(left)
      quad(d, e, door ? 0.223 : 0.195, 0.567, interior)
      if (span < 1) return
      quad(d, e, 0.243, 0.259, '#fffdeb')
      quad(d, e, 0.508, 0.567, '#544964')
      if (span < 3) return
      const rel = (k: number) => d + (e - d) * k
      quad(rel(0.22), rel(0.237), 0.233, 0.51, '#78696a')
      quad(d, e, 0.301, 0.315, '#96655eab')
      quad(d, e, 0.456, 0.475, '#af714b')
      quad(rel(0.78), rel(0.79), 0.245, 0.51, '#94707b96')
      quad(d, e, 0.52, 0.533, '#f5c28176')
      if (!door && span > 5) {
        // Silhouettes and hand grips are clipped to the moving windows.
        c.save()
        c.beginPath()
        c.moveTo(x(left), y(left, 0.233))
        c.lineTo(x(right), y(right, 0.233))
        c.lineTo(x(right), y(right, 0.56))
        c.lineTo(x(left), y(left, 0.56))
        c.clip()
        // A grab strap hangs from the overhead bar on the far side.
        const strap = rel(0.31)
        const grip = (h / strap) * 0.012
        c.strokeStyle = '#735d5f'
        c.lineWidth = Math.max(0.22, grip * 0.26)
        c.beginPath()
        c.moveTo(x(strap), y(strap, 0.308))
        c.lineTo(x(strap), y(strap, 0.336))
        c.ellipse(x(strap), y(strap, 0.348), grip * 0.8, grip, 0, -Math.PI / 2, (3 * Math.PI) / 2)
        c.stroke()
        if (attr % 4 !== 1) {
          const mid = rel(0.58 + ((attr % 3) - 0.5) * 0.053)
          const r = h / mid
          const w = Math.min((((e - d) * side) / (mid * mid)) * 0.155, r * 0.04)
          // A small group of passengers faces alternating directions.
          c.translate(x(mid), y(mid, attr % 3 === 0 ? 0.39 : 0.46))
          c.scale((attr % 2 ? -1 : 1) * w, r * 0.045)
          c.fillStyle = attr % 3 === 0 ? '#20243bda' : '#34314add'
          c.beginPath()
          c.moveTo(-0.91, 0.17)
          c.bezierCurveTo(-1.51, -1.21, 0.84, -1.64, 0.98, -0.39)
          c.lineTo(0.85, -0.27)
          c.lineTo(1.06, 0.16)
          c.lineTo(0.89, 0.23)
          c.quadraticCurveTo(0.82, 0.77, 0.68, 0.77)
          c.lineTo(0.34, 0.76)
          c.lineTo(0.3, 1.11)
          c.quadraticCurveTo(1.24, 1.18, 1.56, 1.56)
          c.lineTo(2.03, 3.84)
          c.lineTo(-2.27, 3.84)
          c.lineTo(-1.83, 1.7)
          c.lineTo(-0.53, 1.04)
          if (attr % 3 === 0) c.lineTo(-0.57, 0.61)
          else {
            c.lineTo(-1.43, 1.47)
            c.lineTo(-1.14, 0.87)
          }
          c.fill()
          c.fillStyle = '#f6be917f'
          c.beginPath()
          c.ellipse(-0.17, -0.79, 0.47, 0.085, -0.12, 0, Math.PI * 2)
          c.fill()
        }
        c.restore()
      }
      if (rel(0.46) > 0 && e < b) {
        path(
          c,
          '#c6f3ff58',
          x(rel(0.74)),
          y(rel(0.74), 0.25),
          x(rel(0.95)),
          y(rel(0.95), 0.25),
          x(rel(0.55)),
          y(rel(0.55), 0.54),
          x(rel(0.46)),
          y(rel(0.46), 0.54),
        )
      }
    }
    function doorPair(d: number, e: number) {
      quad(d - 0.018, e + 0.018, 0.137, 0.874, '#102137')
      if (doors > 0) {
        quad(d, e, 0.169, 0.868, interior)
        quad(d, e, 0.582, 0.725, '#906143')
        quad(d, e, 0.725, 0.811, '#5c6379')
        quad(d, e, 0.811, 0.868, '#b7977f')
        quad(d + 0.09, d + 0.102, 0.17, 0.812, '#6f5a4f')
      }
      const mid = (d + e) / 2,
        offset = (e - d) * 0.36 * doors
      for (const start of [d - offset, mid + offset]) {
        const end = start + (e - d) / 2 - 0.008
        quad(start, end, 0.147, 0.859, wall)
        stripe(start, end)
        quad(start + 0.014, end - 0.019, 0.21, 0.58, '#152646')
        glass(start + 0.024, end - 0.03, 0, true)
        quad(start, start + 0.007, 0.149, 0.859, '#d6e8f9')
      }
      quad(d + 0.115, e - 0.115, 0.11, 0.132, doors > 0 ? '#75ffdb' : '#ffe39f')
    }
    quad(a, b, 0.067, 0.943, '#080e20')
    quad(a, b, 0.065, 0.881, wall)
    quad(a, b, 0.072, 0.082, '#cee7ff')
    quad(a, b, 0.089, 0.13, '#274165')
    quad(a, b, 0.159, 0.615, '#121f3c')
    quad(a, b, 0.618, 0.644, '#d5e8ff')
    stripe(a, b)
    quad(a, b, 0.771, 0.777, '#2e506d74')
    quad(a, b, 0.816, 0.822, '#bfe6ff6f')
    quad(a, b, 0.847, 0.863, '#5576a4')
    quad(a, b, 0.867, 0.875, '#dff5ff')
    quad(a, b, 0.911, 0.925, '#38445a')
    for (let i = 0; i < cars; i++) {
      const d = front + i * coach
      if (d + coach <= a || d >= b) continue
      for (const u of [d + 0.26, d + 3.38]) {
        quad(u, u + 0.44, 0.905, 0.986, '#090e18')
        quad(u, u + 0.44, 0.94, 0.959, '#1e3253')
      }
      for (let j = 0; j < 8; j++) {
        const n = d + 0.13 + 0.492 * j
        if (n >= b || n + 0.48 < a) continue
        if (j !== 1 && j !== 5) glass(n, n + 0.432, i + j)
      }
      // Doors slide outside the adjacent glazing and must occlude it.
      for (const j of [1, 5]) {
        const n = d + 0.13 + 0.492 * j
        if (n - 0.17 < b && n + 0.62 > a) doorPair(n, n + 0.446)
      }
      quad(d + 4.12, d + 4.24, 0.091, 0.896, '#071222')
      quad(d + 4.08, d + 4.104, 0.077, 0.87, '#d9f6ff')
    }
    // City light across the near body and atmospheric falloff into the portal.
    const sheen = c.createLinearGradient(0, vy, vx, vy)
    sheen.addColorStop(0, '#abdbff0c')
    sheen.addColorStop(0.36, '#ffe3a621')
    sheen.addColorStop(0.63, '#628ac829')
    sheen.addColorStop(1, '#01132c83')
    quad(a, b, 0.066, 0.87, sheen)
    if (rear <= portal) {
      quad(rear - 0.1, rear, 0.084, 0.87, '#18233c')
      quad(rear - 0.1, rear - 0.04, 0.671, 0.721, '#ff563e')
      lamp(c, x(rear), y(rear, 0.7), (0.085 * h) / rear, '#ff4e33', 0.83 * smooth((rear - near) * 12))
    }
  }
  if (front > near) {
    const width = bodyWidth / front,
      height = h / front
    c.save()
    c.translate(x(front) - width * 0.5, y(front, 0.99))
    c.scale(width, height * 0.09)
    const shadow = c.createRadialGradient(0, 0, 0.017, 0, 0, 0.6)
    shadow.addColorStop(0, '#02061bed')
    shadow.addColorStop(0.73, '#041021ae')
    shadow.addColorStop(1, '#040c1800')
    c.fillStyle = shadow
    c.fillRect(-0.61, -0.61, 1.22, 1.22)
    c.restore()
    c.drawImage(cab, x(front) - width, y(front, 0), width, height)
    lamp(c, x(front) - width * 0.67, y(front, 0.215), height * 0.148, '#9af4ff', 0.38, 0.066)
    for (const u of [0.16, 0.84]) {
      const px = x(front) - u * width
      const light = (route.day ? 0.48 : 0.82) * smooth((front - near) * 8)
      lamp(c, px, y(front, 0.636), height * 0.218, '#ffbc76', light)
      lamp(c, px, y(front, 0.636), height * 0.45, '#ffeca8', light * 0.74, 0.026)
      lamp(c, px, y(front, 1.076), height * 0.06, '#ffa359', light * 0.61, 2.76)
    }
  }
  c.restore()
}
