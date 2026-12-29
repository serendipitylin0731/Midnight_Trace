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
  function panel(x: number, y: number, w: number, h: number, r: number, ink: string | CanvasGradient) {
    c.fillStyle = ink
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fill()
  }
  function line(d: string, ink: string, weight = 0.5) {
    c.strokeStyle = ink
    c.lineWidth = weight
    c.stroke(new Path2D(d))
  }
  function round(x: number, y: number, r: number, ink: string | CanvasGradient) {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fillStyle = ink
    c.fill()
  }
  // Axles, suspension and splash guards sit behind a wrap-around nose.
  const steel = paint(c, bodyWidth, 0, [
    '#314269',
    '#81a0c6',
    '#e8e8fa',
    '#7794ab',
    '#344564',
    '#7088a5',
    '#f4d8d4',
  ])
  panel(8, 143, 122, 39, 7, '#090d1d')
  for (const x of [27, 95]) {
    panel(x, 167, 16, 21, 1.5, '#090b18')
    panel(x + 11, 171, 4, 16, 0.6, '#36475e')
    panel(x + 11, 171, 1, 16, 0.6, '#6f82a1')
    for (let y = 174; y < 184; y += 2.5) panel(x - 7, y, 14, 0.8, 0.25, '#253251')
  }
  const shell = 'M0 118Q0 71 7 33Q13 1 43 1H96Q119 1 138 14V165L120 175H18Q0 159 0 118Z'
  fill(shell, steel)
  fill('M7 37Q11 0 43 0H95Q119 0 138 14L138 17Q119 6 98 6L37 7Q15 11 7 37Z', '#cdf5ff')
  fill('M80 1H101Q121 2 138 14L116 8Z', '#728aac')
  const lacquer = 'M2 113Q2 83 9 31Q13 5 42 4H94Q126 4 132 39L138 125V139L110 155H26L4 139Z'
  fill(lacquer, band)
  fill(
    lacquer,
    paint(c, 138, 0, [
      '#03102a85',
      '#050e2308',
      '#ffd8c322',
      '#080e2430',
      '#030e2d77',
      '#c7e5ff43',
      '#fad9b722',
    ]),
  )
  line('M8 42Q11 4 42 4H94Q127 4 132 39', '#ffefdfaa', 0.85)
  fill('M2 106L3 92L34 138H104L135 100L138 120L108 152H23Z', '#05153373')
  // The dark front panel curves away around the windscreen. The left shoulder
  // faces the warm open sky, the right stays under the canopy.
  const mask = 'M4 108Q3 85 12 32Q17 8 41 8H94Q119 8 126 34Q135 78 133 109L109 144Q65 150 28 144Z'
  fill(mask, paint(c, 5, 147, ['#324f7e', '#071025', '#172e51', '#091121', '#040815']))
  fill(mask, paint(c, 135, 0, ['#80a0cc50', '#090f1e08', '#07132b00', '#625e8a16', '#fac6ac60']))
  line(mask, '#061126', 0.7)
  const glass =
    'M9 94Q10 68 16 44Q18 33 30 32Q68 30 105 32Q117 33 120 44Q125 65 127 94L103 116Q68 120 34 116Z'
  line(glass, '#000919', 2.1)
  fill(glass, paint(c, -6, 116, ['#5174aa', '#366293', '#233960', '#142542', '#0a172c']))
  c.save()
  c.clip(new Path2D(glass))
  // Curved glass reflects the open side of the platform, fading into the
  // interior on the shaded side. Window lights are laid out once per cab.
  const glow = c.createRadialGradient(114, 83, 1, 107, 76, 80)
  const dusk = ['#ffcc93d3', '#d36f869a', '#666baf5e', '#12274700']
  dusk.forEach((v, i) => glow.addColorStop(i / 3, v))
  c.fillStyle = glow
  c.fillRect(0, 31, 138, 85)
  c.save()
  c.globalAlpha = 0.64
  for (let j = 0; j < 22; j++) {
    const x = 3 + j * 5.9,
      y = 77 - 9 * Math.sin(0.9 * j) - 8 * Math.sin(4.49 * j) - 0.45 * j
    const hairline = j % 5 === 0
    if (hairline) panel(x + 3, y - 5, 0.32, 6, 0, '#213958')
    panel(x, y, 6.2, 42, 0, '#112344b5')
    panel(x, y, 0.5, 39, 0, '#f0c8b553')
    for (let k = 0; k < 8; k++) {
      if ((j * 3 + k) % 5 === 0) continue
      panel(
        x + 0.6,
        y + 1.3 + k * 1.82,
        k % 3 === 0 ? 4 : 2,
        0.54,
        0,
        (k + j) % 3 ? '#9cdeff68' : '#ffd393bb',
      )
    }
    if (hairline) round(x + 3, y - 5, 0.47, '#ff866b')
  }
  c.restore()
  // The overhead beams bow across the wraparound window. White strips are
  // deliberately broken where the platform lights end between spans.
  fill('M4 85Q49 34 130 65L130 62Q50 28 4 80ZM4 58Q52 11 129 45L130 42Q51 5 4 54Z', '#081730bb')
  line('M5 85Q49 34 130 65M6 58Q52 11 129 45', '#bee9ff9c', 0.65)
  fill(
    'M15 70Q23 63 36 58L39 58Q26 63 16 70ZM75 52L90 53L96 55L80 53ZM14 46L28 37L33 36L18 45ZM76 30L97 32L106 35L90 32Z',
    '#d0f7ff',
  )
  fill('M5 26H24L48 98H42ZM25 25H28L57 93H56ZM67 24H81L106 85H102ZM113 29H129L100 99H96Z', '#c4eeff1f')
  fill('M56 21L87 21L54 74L47 77Z M88 21H91L57 74H56Z', '#c4eeff15')
  fill('M10 94Q64 81 126 94L118 119H24Z', '#061125e0')
  fill('M23 93L38 91L42 86H82L88 91H96L103 108H37Z', '#0b1526')
  panel(42, 89, 37, 1.4, 0.5, '#7796b4')
  for (let j = 0; j < 9; j++) panel(51 + j * 2, 92, 1, 0.65, 0, j % 3 === 0 ? '#ffc48f' : '#3c6687')
  fill(glass, paint(c, 136, 0, ['#4390cd33', '#07162f21', '#12284f00', '#ffba9903', '#ffeee04c']))
  c.restore()
  // Recessed LED route board. World X points left here.
  panel(31.5, 12.8, 72, 15.8, 3.7, '#020814')
  panel(32.5, 13.5, 70, 15, 3, '#314967')
  panel(33, 14.2, 69, 13.8, 2.5, '#070c17')
  c.save()
  c.translate(67.5, 23.9)
  c.scale(-1, 1)
  c.textAlign = 'center'
  c.font = 'bold 7.8px monospace'
  c.fillStyle = '#ffe291'
  c.shadowColor = '#ff982c'
  c.shadowBlur = 9
  c.fillText(String(index).padStart(2, '0') + ' EXPRESS', 0, 0)
  c.restore()
  // Headlamp assemblies, weather seals, wipers and air intakes.
  for (let n = 0; n < 2; n++) {
    c.save()
    if (n) {
      c.translate(136, 0)
      c.scale(-1, 1)
    }
    fill('M13 37Q17 7 42 8L41 9Q20 10 13 37Z M3 92L10 43 6 94Z', n ? '#ffdbbd' : '#b6e2ff')
    line('M7 92L14 42Q18 15 34 14', '#bcc9e875')
    line('M9 107L25 114L39 125Q49 131 56 131', '#577391')
    line('M44 102L40 99L27 76L31 78M18 58L41 98', '#061326', 1.65)
    line('M43.5 101L39 99L26 76M17.5 58L40.5 98', '#96aec4', 0.39)
    line('M29 85L45 101H53', '#122c48', 1.25)
    round(45, 102, 2.1, '#14223d')
    round(45, 102, 0.94, '#516486')
    const housing = 'M5 100Q17 105 34 115L47 140Q30 139 14 133L5 119Z'
    fill(housing, '#040a19')
    line(housing, '#516588', 0.67)
    fill('M8 105L32 117L42 136L17 131L10 121Z', '#2a425b')
    fill('M8 105L32 117L33 119L10 108L14 122L18 128L37 132L38 134L17 130L10 121Z', '#d8fcff')
    for (const [x, y, r] of [
      [17.5, 117.5, 5.4],
      [27.4, 122.4, 5],
    ]) {
      round(x, y, r + 0.5, '#101f30')
      round(x, y, r, '#829cab')
      round(x, y, r - 0.7, '#534649')
      round(x, y, r - 1.25, '#ffc664')
      round(x, y, r - 1.95, '#fffdef')
      lamp(c, x, y, r * 1.8, '#ffc57c', 0.36)
    }
    fill(
      'M4 134Q21 145 51 149H69V170H17Q8 158 4 134Z',
      paint(c, 68, 5, ['#344568', '#a3c7e7', '#cee0eb', '#769ac1', '#566e93']),
    )
    fill('M6 138Q29 148 51 149H69V151H52Q33 150 7 140Z', '#effbff')
    fill('M11 149L43 155L46 164L16 159Z', '#13253e')
    line('M14 151L42 156M15 153L43 158M16 155L44 160M17 157L44 162', '#5e7d9b', 0.79)
    line('M18 162L42 166M15 165L42 169', '#43566d', 0.6)
    for (let j = 0; j < 4; j++) panel(19 + j * 3.6, 171, 1.5, 8, 0.3, '#35486a')
    panel(33, 172, 9, 3, 1, '#765230')
    panel(33, 172, 7, 1.5, 0.5, '#ffe48e')
    c.restore()
  }
  // A vertical return around the cab must meet the coach in shadow. Reflected
  // highlights roll gradually around this corner into the sill and stripe.
  c.save()
  c.clip(new Path2D(shell))
  const shoulder = c.createLinearGradient(123, 0, 138, 0)
  shoulder.addColorStop(0, '#fdf6e800')
  shoulder.addColorStop(0.58, '#f4d5ba26')
  shoulder.addColorStop(1, '#172b55a6')
  panel(124, 0, 14, 175, 0, shoulder)
  fill('M126 9L138 16V25L132 22Z M134 33L138 32V114L136 111Z', '#0816338c')
  line('M131 15L138 19M135 29L138 29M136 105L138 106', '#d6eaff83')
  c.restore()
  fill('M122 18Q134 35 136 91V117L135 116Q131 41 122 18Z', '#ffdab477')
  fill('M122 174L138 155V177L123 182H117Z', '#0b1629')
  fill('M121 167Q130 156 136 140L138 140V165L119 174L111 173Z', steel)
  line('M124 164L138 158M116 172L138 163', '#a3cfeb')
  line('M136 128V138M136 144V165', '#313f637d')
  line('M125 144L138 139M132 121L138 124', '#f5f7ffaa', 0.8)
  // Coupler, service hatch and the station's double chevron badge.
  panel(43, 147, 50, 32, 3, '#0c182c')
  panel(44, 147.8, 48, 30, 2.5, '#364961')
  panel(45, 149, 46, 27, 2, '#060e1d')
  for (const x of [48, 88]) {
    panel(x - 1.1, 155, 2.4, 13, 0.7, '#26334b')
    for (const y of [153, 171]) round(x, y, 1, '#6f8ba2')
  }
  panel(52, 156, 32, 13, 1.4, '#364d6c')
  panel(54, 157, 28, 6, 1, '#73869f')
  panel(60, 160, 16, 7, 1, '#19263b')
  panel(63, 162, 10, 2.4, 0.5, '#030b18')
  for (const x of [56, 80]) round(x, 161, 1.3, '#253956')
  fill('M57 126H64L69 131 59 137H53L63 131Z M68 126H75L80 131 70 137H64L74 131Z', '#bbfaff')
  lamp(c, 68, 131, 21, '#55c3ff', 0.14, 0.55)
  return bitmap
}

// Warm window and doorway light falls on the polished platform. Project
// the reflected windows at the same depths as their moving carriages.
export function windowLight(c: Brush, route: CityRoute, t: number) {
  const [vx, vy] = route.rail
  const { front, rear, doors } = sampleTrain(t, vx)
  const near = Math.max(front, side / vx)
  const far = Math.min(rear, portal)
  if (near >= far) return
  c.save()
  c.globalCompositeOperation = 'screen'
  for (let i = 0; i < cars; i++) {
    const d = front + i * coach
    if (d + coach <= near || d >= far) continue
    for (let j = 0; j < 8; j++) {
      const start = d + 0.13 + j * 0.492
      const a = Math.max(near, start)
      const b = Math.min(far, start + 0.432)
      if (a >= b) continue
      const open = j === 1 || j === 5 ? doors : 0
      const x = vx - side / a,
        w = side / a - side / b
      const y = vy + (100 - open * 18) / b
      const length = 45 / a
      if (y - length > 270) continue
      const g = c.createLinearGradient(0, y - length, 0, y + length)
      g.addColorStop(0, '#ffbd6700')
      g.addColorStop(0.5, '#ffcd84')
      g.addColorStop(1, '#ff9a3e00')
      c.globalAlpha = (route.day ? 0.12 : 0.2) + open * 0.22
      c.fillStyle = g
      c.fillRect(x, y - length, w, 2 * length)
    }
  }
  c.restore()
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
    const tones = ['#455977', '#e4eafb', '#7998ba', '#263859', '#e4dce2', '#819bbe', '#152644']
    tones.forEach((v, i) => wall.addColorStop(i / (tones.length - 1), v))
    const interior = c.createLinearGradient(x(a), 0, x(b), 0)
    interior.addColorStop(0, '#efa177')
    interior.addColorStop(0.24, '#ffe1ad')
    interior.addColorStop(0.65, '#fda773')
    interior.addColorStop(1, '#947a83')
    function quad(d: number, e: number, u: number, v: number, color: string | CanvasGradient) {
      d = Math.max(d, a)
      e = Math.min(e, b)
      if (e <= d) return
      path(c, color, x(d), y(d, u), x(e), y(e, u), x(e), y(e, v), x(d), y(d, v))
    }
    function stripe(d: number, e: number) {
      quad(d, e, 125 / 188, 139 / 188, route.band)
      quad(d, e, 0.668, 0.674, '#ffd4b594')
      quad(d, e, 0.734, 0.741, '#061d564f')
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
    quad(a, b, 0.139, 0.152, '#5c708a')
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
    // Highlights at the same depths as the canopy lights. They remain fixed
    // while the doors, passengers and frames move beneath them.
    for (let i = 0; i < 12; i++) {
      const d = 1.28 + i * 0.69
      if (d > b || d + 0.5 < a) continue
      quad(d, d + 0.43, 0.081, 0.09, '#c6edffc6')
      quad(d, d + 0.47, 0.602, 0.621, '#ffe0bd75')
      quad(d, d + 0.45, 0.776, 0.79, '#d7edff94')
    }
    // City light across the near body and atmospheric falloff into the portal.
    const sheen = c.createLinearGradient(0, vy, vx, vy)
    sheen.addColorStop(0, '#abdbff0c')
    sheen.addColorStop(0.36, '#ffe3a61b')
    sheen.addColorStop(0.59, '#4856903f')
    sheen.addColorStop(0.71, '#b9759726')
    sheen.addColorStop(0.83, '#653c5b32')
    sheen.addColorStop(1, '#01132cb9')
    quad(a, b, 0.066, 0.87, sheen)
    if (rear <= portal) {
      quad(rear - 0.1, rear, 0.084, 0.87, '#18233c')
      quad(rear - 0.1, rear - 0.04, 0.671, 0.721, '#ff563e')
      quad(rear - 0.087, rear - 0.048, 0.676, 0.692, '#ffd4a5')
      quad(rear - 0.087, rear - 0.048, 0.701, 0.715, '#ffd4a5')
      quad(rear - 0.09, rear - 0.04, 0.121, 0.131, '#ff5a39')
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
      lamp(c, px, y(front, 0.636), height * 0.199, '#ffbc76', light * 0.67)
      lamp(c, px, y(front, 0.636), height * 0.39, '#ffeca8', light * 0.46, 0.019)
      lamp(c, px, y(front, 1.076), height * 0.06, '#ffa359', light * 0.61, 2.76)
    }
  }
  c.restore()
}
