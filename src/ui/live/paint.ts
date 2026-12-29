// Drawing units are in the original illustration's 1024 x 1536 space.
// A blink is a separate pair of hand-traced upper lids, never a scaled face.
export type Brush = CanvasRenderingContext2D
export type Point = [number, number]
export const turn = Math.PI * 2
export function step(x: number) {
  const t = Math.max(0, Math.min(1, x))
  return t * t * (3 - 2 * t)
}
export function glint(g: Brush, x: number, y: number, size: number, color = '#fff7c8') {
  if (size < 0.15) return
  g.beginPath()
  g.moveTo(x, y - size)
  for (const d of [1, -1]) {
    g.quadraticCurveTo(x + d * size * 0.09, y - d * size * 0.08, x + d * size * 0.75, y)
    g.quadraticCurveTo(x + d * size * 0.09, y + d * size * 0.08, x, y + d * size)
  }
  g.fillStyle = color
  g.fill()
}
export function light(g: Brush, x: number, y: number, r: number, tint: string, strength: number) {
  if (strength < 0.01) return
  const bloom = g.createRadialGradient(x, y, 0, x, y, r)
  bloom.addColorStop(0, tint)
  bloom.addColorStop(1, tint + '00')
  g.save()
  g.globalAlpha *= Math.min(1, strength)
  g.globalCompositeOperation = 'screen'
  g.fillStyle = bloom
  g.fillRect(x - r, y - r, r * 2, r * 2)
  g.restore()
}

export type Lid = {
  start: Point
  end: Point
  top: Point
  closed: Point
  skin: [string, string, string]
  outer: 'start' | 'end'
}
export function blink(g: Brush, eyes: Lid[], t: number, special: number) {
  const beat = (at: number) => step((at + 0.082) / 0.081) * (1 - step((at - 0.024) / 0.11))
  const w = t % 11
  const p = Math.max(
    beat(w - 2.25),
    beat(w - 6.12),
    beat(w - 6.41) * 0.9,
    beat(w - 9.82),
    beat(special - 0.28),
  )
  if (p < 0.03) return
  g.save()
  for (const { start: a, end: b, top, closed, skin, outer } of eyes) {
    const x = top[0] + (closed[0] - top[0]) * p
    const y = top[1] + (closed[1] - top[1]) * p
    const grad = g.createLinearGradient(top[0], top[1], ...closed)
    grad.addColorStop(0, skin[0] + '00')
    grad.addColorStop(0.19, skin[0])
    grad.addColorStop(0.52, skin[1])
    grad.addColorStop(1, skin[2])
    g.beginPath()
    g.moveTo(...a)
    g.quadraticCurveTo(...top, ...b)
    g.quadraticCurveTo(x, y, ...a)
    g.fillStyle = grad
    g.fill()
    g.beginPath()
    const [o, i] = outer === 'start' ? [a, b] : [b, a]
    const d = outer === 'start' ? 1 : -1
    g.moveTo(...o)
    const weight = Math.min(1, Math.hypot(o[0] - i[0], o[1] - i[1]) / 66)
    g.quadraticCurveTo(x, y + 3.5 * weight, ...i)
    g.quadraticCurveTo(x - d * 3, y - 6.6 * weight, ...o)
    g.fillStyle = '#28131b'
    g.fill()
    for (const q of [0.15, 0.22, 0.29]) {
      const bx = (1 - q) ** 2 * o[0] + 2 * q * (1 - q) * x + q ** 2 * i[0]
      const by = (1 - q) ** 2 * o[1] + 2 * q * (1 - q) * y + q ** 2 * i[1]
      g.beginPath()
      g.moveTo(bx, by)
      g.quadraticCurveTo(bx - d * 1.3, by + 1.2, bx - d * 6 * weight, by + weight * (-3 + p * 6))
      g.quadraticCurveTo(bx - d * 2.1, by + 1.8, bx + d * 2.6, by)
      g.fill()
    }
  }
  g.restore()
}

// Build a flexible pendant downwards from its pin, with a phase delay at
// each joint. The tip follows the head bead after the gust has passed.
export function pendant(g: Brush, pin: Point, t: number, gust: number, tone: string) {
  let [x, y] = pin
  const gold = '#ffdf90'
  const angle = (k: number) =>
    0.13 + 0.22 * Math.sin(t * 2.14 - k * 0.16) + (0.1 + gust * 0.34) * Math.sin(t * 3.83 - k * 0.27)
  g.lineWidth = 1.65
  for (let k = 0; k < 8; k++) {
    const a = angle(k)
    g.beginPath()
    g.moveTo(x, y)
    x += 7 * Math.sin(a)
    y += 7 * Math.cos(a)
    g.lineTo(x, y)
    g.strokeStyle = '#843916'
    g.lineWidth = 3
    g.stroke()
    g.lineWidth = 1.2
    g.strokeStyle = gold
    g.stroke()
    if (!(k % 2)) continue
    g.beginPath()
    g.arc(x, y, k === 3 ? 4 : 2.9, 0, turn)
    g.fillStyle = k === 3 ? tone : '#e88d30'
    g.fill()
    g.stroke()
  }
  g.save()
  g.translate(x, y)
  g.rotate(-angle(8))
  g.lineWidth = 2
  g.fillStyle = tone
  g.strokeStyle = '#72341f'
  g.beginPath()
  g.moveTo(0, 0)
  g.bezierCurveTo(-4, 7, -17, 17, 0, 28)
  g.bezierCurveTo(17, 17, 4, 7, 0, 0)
  g.fill()
  g.stroke()
  g.lineWidth = 1.5
  g.strokeStyle = gold
  g.stroke()
  glint(g, -3, 14, 5)
  g.restore()
}
