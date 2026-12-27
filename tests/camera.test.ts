import assert from 'node:assert/strict'
import test from 'node:test'
import { cameraTransition, clamp, initial, margin, relative, scaled, windowRect } from '../src/ui/camera'

test('按键缩放衔接旧画面，远距离跳转不会带出渲染边缘', () => {
  assert.equal(cameraTransition(initial, initial, 640, 360), null)
  const from = { x: 11, y: 7, z: 2 }
  const to = scaled(from, 1.28, 0, 0, 780, 550, 9)
  const start = cameraTransition(from, to, 780, 550)!.start
  assert.ok(Math.abs(start.z * to.z - from.z) < 1e-9)
  assert.ok(Math.abs(start.x + start.z * to.x - from.x) < 1e-9)
  assert.ok(Math.abs(start.y + start.z * to.y - from.y) < 1e-9)
  for (const w of [320, 780, 1280, 4096])
    for (const h of [360, 640, 1080, 2160])
      for (const z of [1, 1.05, 2, 7, 11])
        for (const d of [-1, 0, 1]) {
          const a = clamp({ x: 3020 * d, y: 720 * d, z: 3 }, w, h)
          const b = clamp({ x: -5100 * d, y: 1300 * d, z }, w, h)
          const path = cameraTransition(a, b, w, h)!
          assert.ok(path.duration >= 140 && path.duration <= 280)
          for (const t of [0.01, 0.25, 0.5, 0.75, 0.99, 1]) {
            const k = 1 + t * (path.start.z - 1)
            assert.ok(w / 2 + Math.abs(path.start.x * t) < (w / 2 + margin.x) * k)
            assert.ok(h / 2 + Math.abs(path.start.y * t) < (h / 2 + margin.y) * k)
          }
        }
})

test('相机以指针为中心缩放，临时位移与最终投影一致', () => {
  const w = 1142,
    h = 856
  const v = { x: 27, y: -50, z: 2.15 }
  for (const f of [0.84, 1.2, 1.8, 3, 5])
    for (const x of [-198, 0, 132])
      for (const y of [-193, 0, 214]) {
        const next = scaled(v, f, x, y, w, h, 10)
        const delta = relative(v, next)
        for (const key of ['x', 'y'] as const) {
          const origin = key === 'x' ? x : y
          assert.ok(Math.abs((origin - v[key]) / v.z - (origin - next[key]) / next.z) < 1e-6)
          assert.ok(Math.abs(delta[key] + v[key] * delta.z - next[key]) < 1e-6)
        }
      }
})
test('缩放和平移后总览缩略框保持在线网内部', () => {
  for (const w of [320, 390, 1071, 2380])
    for (const z of [1, 1.94, 4.9, 10])
      for (const x of [-100000, 74, 7777]) {
        const view = clamp({ x, y: -x, z }, w, 610)
        const box = windowRect(view, w, 610)
        assert.ok(box.x >= -1e-6 && box.x + box.width <= 1000.000001)
        assert.ok(box.y >= -1e-6 && box.y + box.height <= 740.000001)
        assert.equal(box.width, 1000 / z)
      }
})
