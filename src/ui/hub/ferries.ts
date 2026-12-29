import type { CityRoute } from './cityRoutes'
import { lamp } from './nightTrain'

type Channel = NonNullable<CityRoute['river']>
type Brush = CanvasRenderingContext2D

const fleet = {
  liner: { width: 66, mast: [0.615, 0.94], bow: 0.906 },
  catamaran: { width: 58, mast: [0.562, 0.943], bow: 0.915 },
  barge: { width: 56, mast: [0.695, 0.94], bow: 0.854 },
}
export function vesselFor(city: string, day: boolean) {
  if (['hangzhou', 'wuxi', 'suzhou', 'nanchang', 'xian', 'wuhan', 'beijing'].includes(city)) return 'barge'
  return day ? 'catamaran' : 'liner'
}

export const crossing = 54
// The channel describes the water between banks. Continue past its visible
// part until the stern AND the wake have disappeared behind the near quay.
export function ferryPosition(t: number, [left, right, y, depth]: Channel) {
  const phase = ((t + 3.5) % crossing) / crossing
  return {
    x: left - 42 + (right - left + 198) * phase,
    y: y + depth - 0.24 + Math.sin(t * 1.58) * 0.23,
  }
}

function wash(c: Brush, t: number, width: number) {
  // Foam fans out from the stern. The bow wave starts at the waterline.
  for (let i = 0; i < 113; i++) {
    const u = (t * 0.195 + i * 0.618) % 1
    const bow = i < 42
    const v = Math.sin(i * 126.4 + t * 1.9)
    const x = bow ? width * (0.415 - u * 0.67) : -width * 0.445 - u * 62
    const y = u * (bow ? 2.6 : 7) * ((i % 5) / 5 + 0.3) + v * (0.25 + u * 0.65)
    c.globalAlpha = (bow ? 0.83 : 0.62) * (1 - u) ** 1.6
    c.fillStyle = i % 3 ? '#e4fbff' : '#92d8ff'
    c.fillRect(x, y - 0.3, 0.9 + (i % 5) * 0.68 + u * 4, 0.19 + 0.43 * (1 - u))
  }
  c.globalAlpha = 1
}

function hull(c: Brush, t: number, boat: HTMLImageElement, model: keyof typeof fleet, day: boolean) {
  const { width, mast, bow } = fleet[model]
  const height = (width * boat.naturalHeight) / boat.naturalWidth
  // Sample the actual decks in broken mirror strips. Only the water moves.
  for (let i = 0; i < 32; i++) {
    const k = i / 32
    const dx = (Math.sin(83 * k + t * 2.3) + 0.62 * Math.cos(179 * k - t * 1.66)) * (0.32 + 3.5 * k)
    c.globalAlpha = 0.7 * (1 - k) ** 1.26
    c.drawImage(
      boat,
      0,
      (1 - k - 1 / 32) * boat.naturalHeight,
      boat.naturalWidth,
      boat.naturalHeight / 32,
      -width / 2 + dx,
      i * 0.52,
      width,
      0.65,
    )
  }
  for (let i = 0; i < 36; i++) {
    const k = (i * 0.419 + t * 0.31) % 1
    const col = (((i % 6) - 3) * width) / 7
    const wave = Math.sin(i * 95.41 + t * 2.2)
    c.globalAlpha = (1 - k) * (day ? 0.29 : 0.56)
    c.fillStyle = day || (model === 'liner' && i % 6 === 1) ? '#8edbff' : '#ffd791'
    c.fillRect(col + wave * 2.7, k * 14 + 2, 1.75 + wave + 2 * k, 0.37)
  }
  c.globalAlpha = 1
  c.drawImage(boat, -width / 2, -height, width, height)
  const warm = model === 'barge'
  if (!day) {
    // Sodium window light stays inside the passenger compartments.
    for (const column of [-0.285, -0.157, -0.051, 0.066, 0.195]) {
      lamp(c, column * width, -height * (warm ? 0.45 : 0.17), 3.2, '#ffa035', 0.24, 0.44)
    }
    lamp(c, (bow - 0.5) * width, -height * (warm ? 0.33 : 0.18), 3.8, '#ffe6aa', 0.81)
    lamp(
      c,
      (mast[0] - 0.5) * width,
      -height * mast[1],
      1.42,
      '#ff6753',
      0.44 + Math.max(0, Math.cos(t * 3)) ** 6 * 0.43,
    )
    lamp(c, -width * 0.44, -height * (warm ? 0.33 : 0.12), 2.6, '#ffbd73', 0.78)
  }
  wash(c, t, width)
}

export function ferry(
  c: Brush,
  t: number,
  channel: Channel,
  city: string,
  day: boolean,
  boat: HTMLImageElement | null,
) {
  const [a, b, y, depth] = channel
  c.save()
  for (let i = 0; i < 69; i++) {
    const k = i * 492.273,
      delta = Math.cos(t * 2.4 + k)
    const xx = a + (k % 1) * (b - a) + Math.sin(t * 0.78 + i) * 2
    c.globalAlpha = 0.14 + 0.13 * delta
    c.fillStyle = i % 5 < 3 ? '#89eaff' : day ? '#ffffdf' : '#ffd594'
    c.fillRect(xx, y + ((k * 42) % 1) * depth, 3 + delta * 2, 0.34 + (i % 3) * 0.11)
  }
  const p = ferryPosition(t, channel)
  if (boat && p.x > -34 && p.x < b + 128) {
    c.translate(p.x, p.y)
    hull(c, t, boat, vesselFor(city, day), day)
  }
  c.restore()
}
