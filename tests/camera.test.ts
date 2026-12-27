import assert from 'node:assert/strict'
import test from 'node:test'
import { clamp, relative, scaled, windowRect } from '../src/ui/camera'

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
