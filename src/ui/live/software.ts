import type { BufferGeometry } from 'three'
import type { Acting } from './acting'
import { step, type Brush } from './paint'

// Keep the same joint blend on browsers without WebGL2 or during context
// loss. Rasterize at a bounded resolution, then ink the face at display size.
export function software(actor: Acting, image: HTMLImageElement, mesh: BufferGeometry, framing: number) {
  const w = 512,
    h = 768
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(image, 0, 0, w, h)
  const source = ctx.getImageData(0, 0, w, h)
  if (actor.kind === 'origami') {
    for (let y = 0; y < h; y++) {
      const edge = Math.max(
        step((y / h - 0.3) / 0.02) * (1 - step((y / h - 0.455) / 0.025)),
        step((y / h - 0.94) / 0.06),
      )
      for (let x = 0; x < w * 0.075; x++)
        source.data[4 * (x + y * w) + 3] *= 1 - edge * (1 - step(x / (w * 0.075)))
    }
  }
  const texture = new Uint32Array(source.data.buffer)
  const frame = ctx.createImageData(w, h)
  const pixels = new Uint32Array(frame.data.buffer)
  const depth = new Float32Array(w * h)
  const bind = mesh.getAttribute('position').array
  const bones = mesh.getAttribute('joints').array
  const weights = mesh.getAttribute('influence').array
  const faces = mesh.index!.array
  const pos = new Float32Array(bind.length)
  function project() {
    for (let v = 0, i = 0; v < bind.length; v += 3, i += 4) {
      const x = bind[v],
        y = bind[v + 1],
        z = bind[v + 2]
      let u = 0,
        r = 0,
        d = 0
      for (let k = i; k < i + 4 && weights[k] > 0; k++) {
        const m = actor.bones[bones[k]].elements
        u += weights[k] * (m[0] * x + m[4] * y + m[8] * z + m[12])
        r += weights[k] * (m[1] * x + m[5] * y + m[9] * z + m[13])
        d += weights[k] * (m[2] * x + m[6] * y + m[10] * z + m[14])
      }
      // Shift by half a pixel to sample each pixel at its centre.
      pos[v] = (w + (u - w) * framing) / 2 - 0.5
      pos[v + 1] = h + (r / 2 - h) * framing - 0.5
      pos[v + 2] = d
    }
  }
  function triangle(a: number, b: number, c: number) {
    const ax = pos[a],
      ay = pos[a + 1]
    const bx = pos[b] - ax,
      by = pos[b + 1] - ay,
      cx = pos[c] - ax,
      cy = pos[c + 1] - ay
    const det = bx * cy - by * cx
    if (Math.abs(det) < 0.0001) return
    const left = Math.max(0, Math.ceil(ax + Math.min(0, bx, cx)))
    const right = Math.min(w - 1, Math.floor(ax + Math.max(0, bx, cx)))
    const top = Math.max(0, Math.ceil(ay + Math.min(0, by, cy)))
    const bottom = Math.min(h - 1, Math.floor(ay + Math.max(0, by, cy)))
    const du = cy / det,
      dv = -by / det
    for (let y = top; y <= bottom; y++) {
      let u = (left - ax) * du - ((y - ay) * cx) / det
      let v = (left - ax) * dv + ((y - ay) * bx) / det
      for (let x = left; x <= right; x++, u += du, v += dv) {
        const t = 1 - u - v
        if (u < -0.00001 || v < -0.00001 || t < -0.00001) continue
        const z = pos[a + 2] * t + pos[b + 2] * u + pos[c + 2] * v
        const index = y * w + x
        if (z < depth[index]) continue
        const sx = Math.min(w - 1, Math.floor((bind[a] * t + bind[b] * u + bind[c] * v) / 2))
        const sy = Math.min(h - 1, Math.floor((bind[a + 1] * t + bind[b + 1] * u + bind[c + 1] * v) / 2))
        const texel = sx + w * sy
        if (source.data[texel * 4 + 3] < 5) continue
        pixels[index] = texture[texel]
        depth[index] = z
      }
    }
  }
  return (g: Brush) => {
    pixels.fill(0)
    depth.fill(-Infinity)
    project()
    for (let i = 0; i < faces.length; i += 3) triangle(3 * faces[i], 3 * faces[i + 1], 3 * faces[i + 2])
    ctx.putImageData(frame, 0, 0)
    g.drawImage(canvas, 0, 0, 1024, 1536)
  }
}
