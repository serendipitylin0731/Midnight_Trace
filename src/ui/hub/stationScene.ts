import { lamp, path } from './nightTrain'
import type { Waterfront } from './landmarks'
import { drawHarbor, rng } from './harbor'
import {
  wetWeather,
  stationRail,
  centerX,
  deckHeight as deck,
  quayWidth,
  portalDepth as mouth,
  type CityRoute,
} from './cityRoutes'

type Brush = CanvasRenderingContext2D
const [vx, vy, , drop] = stationRail
export const lip = 74
export const quayY = (x: number) => vy + ((x - vx) * deck) / quayWidth
export const edgeY = (x: number) => vy + ((vx - x) * deck) / lip
const X = (x: number, z: number) => vx + x / z
const Y = (y: number, z: number) => vy + y / z
type Tint = string | CanvasGradient
const palette = (c: Brush, x: number, y: number, u: number, v: number, ...cols: string[]) => {
  const g = c.createLinearGradient(x, y, u, v)
  cols.forEach((col, i) => g.addColorStop(i / (cols.length - 1), col))
  return g
}
function line(c: Brush, t: Tint, w: number, ...v: number[]) {
  c.strokeStyle = t
  c.lineWidth = w
  c.beginPath()
  for (let i = 0; i < v.length; i += 2) c.lineTo(v[i], v[i + 1])
  c.stroke()
}
// A quad with two parallel edges projected towards the same vanishing point.
// The wall, catenary, rails and platform are built in the train's local units.
function strip(c: Brush, tint: Tint, a: number, b: number, x: number, y: number, u: number, v: number) {
  path(c, tint, X(x, a), Y(y, a), X(u, a), Y(v, a), X(u, b), Y(v, b), X(x, b), Y(y, b))
}
export interface StationArt {
  waterfront: Waterfront
  city: string
  title: string
  index: number
  route: CityRoute
}
const roof = -182
const eave = 54
export const stationMatrix = (w: number, h: number) => [-w / 480, 0, 0, h / 270, w, 0] as const
function faceRiver(c: Brush) {
  c.translate(480, 0)
  c.scale(-1, 1)
}
function structure(c: Brush, art: StationArt) {
  const {
    route: { band, day },
  } = art
  const cold = day ? '#86d9ff' : '#4ab9ff'
  const fade = palette(c, 0, 0, 185, 55, day ? '#426384' : '#111c36', day ? '#93b8d2' : '#253559', '#0a152c')

  // The glass shed above the railway. Long soffit panels and ribs are at
  // regular depth intervals so they contract in the distance.
  const side = -283
  const overhead = (t: Tint, x: number, u: number, a = 0.52, b = mouth) => strip(c, t, a, b, x, roof, u, roof)
  for (let i = 0; i < 11; i++) {
    const x = side + i * 27
    overhead(i % 3 === 0 ? '#182741' : '#091428', x, x + 27)
    overhead(fade, x + 2, x + 25)
    overhead('#7192c645', x + 2, x + 3)
    overhead('#04102be3', x + 24, x + 25)
  }
  for (const x of [-254, -167, -63, -35]) {
    overhead('#061127', x - 6, x + 5)
    overhead('#263958', x - 4, x + 4)
    overhead('#80a0d3', x - 3, x - 2)
  }
  // A cantilevered skylight extends the track roof out over the platform.
  // The runners, cross members and lit edge share the rails' vanishing point.
  overhead(palette(c, 180, 0, 227, 100, '#16385f85', '#5983ac44', '#0d1834b6'), 12, eave)
  for (const x of [13, 30, eave - 5]) {
    overhead('#091329', x - 5, x + 4)
    overhead('#30405c', x - 4, x + 2)
    overhead('#92b1d9', x + 2, x + 3)
    overhead('#bceaff48', x + 5, x + 10)
  }
  // Recessed ribbed wall with light strips, glass clerestory and pillars.
  const wall = (t: Tint, y: number, v: number, a = 1, b = mouth) => strip(c, t, a, b, side, y, side, v)
  wall(fade, roof, -136)
  wall(palette(c, 0, 90, 0, 192, '#29385d', '#112944', '#0a1931', '#38435d'), -25, drop)
  // Continuous glass on the far side: the opposite bank remains visible
  // through the opening, without a separately painted station wall.
  wall(palette(c, 0, 48, 0, 150, '#02163190', '#49b6f64d', '#101d3890'), -136, -24)
  wall('#b8eeff', -27, -25)
  for (let y = -173; y < -136; y += 6) wall('#030d1d', y, y + 2)
  for (let y = 16; y < 65; y += 4) wall('#030c21', y, y + 1.5)
  for (const [y, col] of [
    [-10, band],
    [-5, '#fff3bd'],
    [3, '#657595'],
    [10, '#041529'],
  ] as const)
    wall(col, y, y + 3)
  for (let d = 8.98; d > 1; d -= 0.21) {
    wall('#071223', -132, -27, d, d + 0.032)
    wall('#85beee', -132, -27, d + 0.033, d + 0.041)
  }
  for (let i = 11; i >= 0; i--) {
    const z = 1.28 + i * 0.69
    for (const x of [-219, -73, 9]) {
      overhead('#070f20', x - 8, x + 8, z, z + 0.55)
      overhead('#294465', x - 6, x + 6, z + 0.015, z + 0.53)
      overhead('#90caff', x - 4, x + 4, z + 0.045, z + 0.49)
      overhead('#ffffff', x - 2, x + 2, z + 0.05, z + 0.49)
      lamp(c, X(x, z + 0.23), Y(roof, z + 0.23), 52 / z, cold, 0.52)
    }
    overhead('#030c1e', side, eave, z, z + 0.063)
    path(
      c,
      '#0a172d',
      X(side, z),
      Y(roof, z),
      X(eave, z),
      Y(roof, z),
      X(eave, z),
      Y(roof + 8, z),
      X(side, z),
      Y(roof + 8, z),
    )
    line(c, '#7284ac', 0.85 / z, X(side, z), Y(roof + 2, z), X(eave, z), Y(roof + 2, z))
    line(c, '#c5dfff', 1 / z, X(12, z), Y(roof + 8, z), X(eave, z), Y(roof + 8, z))
    lamp(c, X(eave - 12, z), Y(roof + 6, z), 16 / z, '#ffb382', 0.65)
    if (z < 1.49) continue
    wall('#050f20', roof, drop, z, z + 0.082)
    const p = (x: number, y: number) => [X(x, z), Y(y, z)]
    path(
      c,
      '#1d3050',
      ...p(side, roof),
      ...p(side + 70, roof),
      ...p(side + 38, roof + 21),
      ...p(side + 13, roof + 68),
      ...p(side + 13, drop),
      ...p(side, drop),
    )
    line(
      c,
      '#658bac',
      1.7 / z,
      ...p(side + 70, roof),
      ...p(side + 37, roof + 21),
      ...p(side + 13, roof + 68),
      ...p(side + 13, drop),
    )
    for (let j = 0; j < 3; j++)
      line(c, '#fcca78', 3 / z, ...p(side + 3, 21 + j * 6), ...p(side + 11, 18 + j * 6))
    lamp(c, X(side + 8, z), Y(roof + 29, z), 14 / z, '#ffac6f', 0.8)
  }
  for (const x of [-173, -148, -123]) strip(c, '#09122b', 1, mouth, x, -144, x + 1.5, -144)
  strip(c, '#0d172c', 1, mouth, eave, roof, eave, roof + 10)
  strip(c, '#52739c', 1, mouth, eave, roof + 6, eave, roof + 8)
  strip(c, '#ffe5c2', 1, mouth, eave, roof + 9, eave, roof + 10)
  // Cantilever and arch share the last truss at the tunnel entrance.
  const tip = X(eave, mouth),
    under = Y(roof + 10, mouth)
  path(
    c,
    '#061327',
    148,
    154,
    148,
    under - 2,
    tip,
    under - 2,
    tip,
    under + 1,
    184,
    under + 2,
    179,
    134,
    179,
    154,
  )
  line(c, '#93abcb', 0.6, tip, under + 1, 184, under + 2, 179, 134, 179, 150)
  // Portal lines up with the train's depth cutoff.
  const l = X(-250, mouth),
    r = X(-77, mouth),
    top = Y(-137, mouth),
    base = Y(drop, mouth)
  c.fillStyle = '#010613'
  c.fillRect(l, top, r - l, base - top)
  line(c, '#7687af', 0.8, l - 1, base, l - 1, top - 1, r + 1, top - 1, r + 1, base)
  line(c, band, 0.6, l - 3, base, l - 3, top - 3, r + 3, top - 3, r + 3, base)
  for (let i = 0; i < 6; i++) line(c, '#9dc3ec', 0.47, 154 + i * 3, 126, 155.5 + i * 3, 126)
  lamp(c, l - 3, top + 2, 2.1, '#50ffe7', 0.95)
  lamp(c, r + 3, top + 2, 2.1, '#50ffe7', 0.95)
}
function wayfinding(c: Brush, art: StationArt) {
  c.save()
  // The sign hangs on the beam above the portal and faces the viewer.
  c.translate(185, 87)
  c.transform(-0.75, -0.025, 0, 0.75, 0, 0)
  for (const x of [8, 56]) {
    line(c, '#051127', 1.8, x, -120, x, 0)
    line(c, '#8fb4d8', 0.43, x - 0.38, -120, x - 0.38, 0)
  }
  path(c, '#02091a', 0, 0, 65, 0, 67, 2, 67, 18, 2, 18, 0, 16)
  c.fillStyle = palette(c, 0, 0, 60, 17, '#243e5b', '#071228', '#132942')
  c.fillRect(0.7, 0.7, 64, 15.6)
  line(c, '#6286a4', 0.43, 0, 16, 0, 0, 65, 0, 65, 16, 0, 16)
  c.fillStyle = art.route.band
  c.fillRect(2, 2, 14, 12)
  c.fillRect(18, 12, 42, 1)
  c.textBaseline = 'middle'
  c.fillStyle = '#fff'
  c.font = 'bold 8px monospace'
  c.fillText(String(art.index).padStart(2, '0'), 4, 8.65)
  c.fillStyle = '#e3f9ff'
  c.font = 'bold 7px sans-serif'
  c.fillText(art.title, 18, 7.3, 31)
  for (const x of [52, 56]) line(c, '#89ffe4', 1.3, x, 4, x + 3, 7, x, 10)
  lamp(c, 62, 3, 1.75, '#76fff3', 0.9)
  c.restore()
}
function tracks(c: Brush, art: StationArt) {
  const rand = rng(41)
  const ground = (t: Tint, x: number, u: number, a = 0.36, b = mouth, y = drop + 4) =>
    strip(c, t, a, b, x, y, u, y)
  ground(palette(c, 0, 148, 0, 270, '#172036', '#27243c', '#040d1c'), -304, -66)
  for (let i = 0; i < 1500; i++) {
    const z = 0.5 + rand() * 1.57,
      x = X(-76 - 213 * rand(), z),
      y = Y(drop + 4, z)
    c.fillStyle = rand() > 0.5 ? '#b1bbc33a' : '#0608188d'
    c.fillRect(x, y, 1.7 / z, 0.48 / z)
  }
  for (let z = mouth; z > 0.4; z -= 0.112) {
    ground('#081127', -246, -97, z, z + 0.041, drop + 2)
    ground('#39435a', -246, -97, z, z + 0.023, drop + 2)
    ground('#635755', -246, -97, z + 0.016, z + 0.02, drop + 2)
    for (const x of [-187, -119]) {
      ground('#11162b', x - 10, x + 10, z, z + 0.04, drop + 1)
      ground('#847578', x - 5, x - 3, z, z + 0.026, drop + 1)
    }
  }
  for (const x of [-187, -119]) {
    ground('#0a1023', x - 5, x + 7, 0.4, mouth, drop + 2)
    strip(c, '#526280', 0.41, mouth, x - 1.7, drop, x - 1.7, drop + 3)
    ground(
      palette(c, 5, 242, 145, 155, '#8497b1', '#ffe0af', '#a8cffd', '#604a69', '#e4f5ff'),
      x - 1.7,
      x + 1.7,
      0.41,
      mouth,
      drop,
    )
    ground('#fcf8ed', x + 1, x + 1.5, 0.4, mouth, drop)
  }
  ground('#060713', -273, -254, 0.46, mouth, drop - 5)
  for (let i = 0; i < 4; i++)
    ground(i % 2 ? '#444e6e' : '#11162f', -270 + i * 3, -268 + i * 3, 0.46, mouth, drop - 6)
  for (let z = 1.73; z < 8.9; z += 0.69) {
    lamp(c, X(-260, z), Y(drop - 6, z), 29 / z, art.route.day ? '#b8f5ff' : '#ff995b', 0.66, 0.38)
    lamp(c, X(-180, z), Y(drop, z), 37 / z, '#ff9d5b', 0.36, 0.25)
  }
}

// Both the quay railing and the train point to the same track horizon.
// Posts stay on the outer lip even when the entire viewport is resized.
export function drawParapet(c: Brush, daylight: number) {
  const bar = (col: Tint, top: number, low: number) =>
    strip(c, col, 0.24, mouth, quayWidth, top, quayWidth, low)
  const frame = 'rgb(' + [12 + 27 * daylight, 24 + 63 * daylight, 53 + 68 * daylight].join(',') + ')'
  bar(palette(c, 0, 139, 0, 251, '#7fc5ff12', '#10366932', '#85c9ff2b'), -3, deck)
  bar(frame, deck - 2.4, deck + 0.36)
  bar('#83ace6', deck - 2.55, deck - 2.15)
  bar('#c1887e', deck - 1.7, deck - 1.32)
  for (let i = 0; i < 28; i++) {
    const z = 0.31 + i * 0.315
    const west = X(quayWidth, z),
      top = Y(-2, z),
      end = Y(deck, z)
    line(c, frame, 2.4 / z, west, top, west, end)
    line(c, '#81b8de', 0.41 / z, west - 0.96 / z, top, west - 0.96 / z, end)
    line(c, '#fff0cc', 0.24 / z, west + 0.82 / z, top, west + 0.82 / z, end)
    for (const offset of [4, 32]) {
      const level = Y(offset, z)
      c.fillStyle = '#11253e'
      c.fillRect(west - 2 / z, level, 4 / z, 1.45 / z)
      c.fillStyle = '#b5e9ff'
      c.fillRect(west - 0.35 / z, level + 0.44 / z, 0.68 / z, 0.44 / z)
    }
    if (i % 2 === 0) {
      const light = Y(26, z)
      line(c, '#ffbf76', 0.92 / z, west, light, west, end - 3 / z)
      lamp(c, west, Y(31, z), 6 / z, '#ff9659', 0.77, 1.3)
      lamp(c, west - 1, end + 2 / z, 3 / z, '#ffb375', 0.66, 2.1)
    }
  }
  bar('#081937', -4, -1.22)
  bar('#fff2da', -3.98, -3.54)
  bar('#91b8e3', -2.08, -1.6)
}
export function skylineWindow(c: Brush) {
  faceRiver(c)
  const ridge = (y: number) => centerX - ((vy - y) * eave) / (-roof - 10)
  c.beginPath()
  c.moveTo(0, 0)
  c.lineTo(ridge(0), 0)
  c.lineTo(ridge(Y(roof + 10, mouth)), Y(roof + 10, mouth))
  c.lineTo(centerX - quayWidth / mouth, Y(deck, mouth))
  c.lineTo(0, quayY(480))
  c.closePath()
  c.clip()
}

function terrace(c: Brush, art: StationArt) {
  // Cache the view above the horizon once, before tiling. At each depth
  // the reflected ceiling crosses the deck along the same line as its truss.
  const mirror = document.createElement('canvas')
  mirror.width = c.canvas.width
  mirror.height = Math.ceil((c.canvas.height * vy) / 270)
  mirror.getContext('2d')!.drawImage(c.canvas, 0, 0)
  const rand = rng(101 + art.index)
  const day = art.route.day
  c.save()
  deckWindow(c)
  const tiles = palette(
    c,
    0,
    144,
    0,
    270,
    ...(day ? ['#8097a3', '#56688a', '#3a5674'] : ['#536588', '#172441', '#17223d']),
  )
  c.fillStyle = tiles
  c.fillRect(0, 144, 480, 128)
  // Reflect the roof around the deck plane. Sample only the completed
  // architecture. Each broken row has the same depth as its ceiling light.
  c.save()
  const stride = mirror.width / 480
  c.translate(480, 0)
  c.scale(-1, 1)
  for (let y = 150; y < 271; y += 0.52) {
    const sourceY = vy + ((y - vy) * roof) / (deck * 2 - roof)
    const scatter = (rand() - 0.5) * (y - vy) * 0.059
    c.globalAlpha = (wetWeather(art.route.weather) ? 0.56 : 0.28) + rand() * 0.39
    c.drawImage(
      mirror,
      0,
      ((sourceY + scatter) * mirror.height) / vy,
      mirror.width,
      1.71 * stride,
      (rand() - 0.5) * 2,
      y,
      480,
      0.74,
    )
  }
  c.restore()
  for (let i = 0; i < 50; i++) {
    const x = rand() * 480,
      w = rand() * 6 + 1
    const glow = palette(c, 0, 150, 0, 270, '#ffffff00', i % 3 ? '#5abaff28' : '#fc699c36', '#f7eac600')
    path(c, glow, x, 150, x + w, 150, x + w * 1.2 + 2, 270, x - 2, 270)
  }
  for (let z = 6; z > 0.305; z -= 0.074) {
    const y = Y(deck, z),
      y2 = Y(deck, z + 0.074)
    const a = X(-lip, z)
    for (let k = 0; k < 15; k++) {
      const x = k * 24 - lip
      strip(c, 'rgba(3,9,35,' + rand() * 0.17 + ')', z, z + 0.074, x, deck, x + 24, deck)
    }
    line(c, '#070f25a1', 0.32 / z, a, y, 480, y)
    line(c, '#d4e8ff47', 0.2 / z, a, y2 + 0.23 / z, 480, y2 + 0.23 / z)
  }
  for (let k = -2; k < 18; k++) {
    const x = k * 24 - lip
    strip(c, '#040a1dae', 0.28, 9, x, deck, x + 0.32, deck)
    strip(c, '#e2f4ff47', 0.28, 9, x + 0.32, deck, x + 0.47, deck)
  }
  for (let i = 0; i < 1200; i++) {
    const x = rand() * 480,
      y = rand() * 120 + 150
    c.fillStyle = i % 3 ? '#def7ff26' : '#05233a54'
    c.fillRect(x, y, rand() * 5, 0.16 + rand() * 0.28)
  }
  for (const [x, col] of [
    [89, '#39d1ff'],
    [100, '#ffb956'],
    [221, '#fc8987'],
  ] as const) {
    lamp(c, x, 228, 12, col, 0.24, 4.6)
  }
  // Track-side basalt nosing and the ribbed tactile strip share the same plane.
  const row = (col: Tint, a: number, b: number) => strip(c, col, 0.28, mouth, a, deck, b, deck)
  row('#040a18', -lip, -lip + 1.8)
  row('#b0c9d4', -lip + 0.4, -lip + 1.05)
  row('#4c5772', -lip + 1.5, -lip + 7.3)
  row('#fff6dc', -lip + 5, -lip + 6.3)
  row('#030a1c', -lip + 6.4, -lip + 6.9)
  row('#1c2541', -lip + 7, -lip + 10.6)
  row(palette(c, 0, 150, 0, 270, '#b06b42', '#ffe788', '#c97c31', '#ffcf5e'), -lip + 10.6, -lip + 19.7)
  row('#ffeda1', -lip + 11, -lip + 11.33)
  row('#966431', -lip + 19.7, -lip + 20.4)
  for (let i = 0; i < 175; i++) {
    const z = 0.32 + i * 0.011
    if (i % 9 === 0) strip(c, '#442e2680', z, z + 0.0012, -lip + 7, deck, -lip + 21, deck)
    for (let j = 0; j < 4; j++) {
      const x = X(-lip + 12.3 + j * 1.96, z),
        y = Y(deck, z)
      c.fillStyle = '#865325c2'
      c.fillRect(x, y, 0.96 / z, 0.41 / z)
      c.fillStyle = '#ffefae'
      c.fillRect(x, y - 0.19 / z, 0.8 / z, 0.21 / z)
    }
  }
  for (let i = 0; i < 13; i++) {
    const z = 0.42 + i * 0.14
    strip(c, '#0b1227', z, z + 0.061, -lip + 2, deck, -lip + 4.1, deck)
    strip(c, '#c6ffff', z + 0.004, z + 0.057, -lip + 2.7, deck, -lip + 3.3, deck)
    lamp(c, X(-lip + 3, z + 0.03), Y(deck, z + 0.03), 6 / z, '#5efaff', 0.55, 0.6)
  }
  c.restore()
}
export function deckWindow(c: Brush) {
  c.beginPath()
  c.moveTo(0, edgeY(0))
  c.lineTo(X(-lip, mouth), Y(deck, mouth))
  c.lineTo(X(quayWidth, mouth), Y(deck, mouth))
  c.lineTo(480, quayY(480))
  c.lineTo(480, 270)
  c.lineTo(0, 270)
  c.closePath()
  c.clip()
}
export function railWindow(c: Brush) {
  c.beginPath()
  c.moveTo(0, 0)
  c.lineTo(188, 0)
  c.lineTo(188, Y(deck, mouth))
  c.lineTo(X(-lip, mouth), Y(deck, mouth))
  c.lineTo(0, edgeY(0))
  c.closePath()
  c.clip()
}
export function drawStation(c: Brush, art: StationArt, still = false) {
  c.save()
  faceRiver(c)
  drawHarbor(c, art.city, art.route, art.waterfront, still)
  c.restore()
  structure(c, art)
  wayfinding(c, art)
  tracks(c, art)
  terrace(c, art)
}
