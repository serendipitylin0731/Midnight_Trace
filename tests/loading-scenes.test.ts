import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { drawScene, sceneFrame, scenes } from '../src/ui/loadingScenes'

test('loading art has its own files and every shuffle exhausts all images before repeating', () => {
  assert.deepEqual(readdirSync('public/loading').sort(), scenes.map(([id]) => id + '.webp').sort())
  const all = new Set(scenes.map(([id]) => id))
  assert.equal(all.size, scenes.length)
  let history: unknown = 'damaged preference'
  let last: string | undefined
  for (const r of [0, 0.37, 0.9999]) {
    const shown = new Set<string>()
    for (const _ of scenes) {
      const next = drawScene(history, r)
      // Warming a bitmap alone cannot consume this picture.
      assert.deepEqual(drawScene(history, r), next)
      assert.notEqual(next.scene[0], last)
      assert.notEqual(drawScene(history, r, next.scene[0]).scene[0], next.scene[0])
      last = next.scene[0]
      shown.add(last)
      history = next.history
    }
    assert.deepEqual(shown, all)
  }
})

test('every loading picture keeps its subjects visible and above the footer at supported aspect ratios', () => {
  const original = 1672 / 941
  for (const [id, , , bounds] of scenes) {
    for (const viewport of [6 / 5, 4 / 3, 3 / 2, 16 / 10, 16 / 9, 844 / 390, 21 / 9, 32 / 9]) {
      const { width, height, x, y } = sceneFrame(bounds, viewport, original)
      const show = (viewport * width) / height / original
      const horizontal = Math.min(1, show)
      const vertical = Math.min(1, 1 / show)
      const dx = (1 - horizontal) * x
      const dy = (1 - vertical) * y
      const [left, top, right, bottom] = bounds
      const tag = id + ' at ' + viewport
      assert.ok(width <= 1 && height <= 1 && Math.max(width, height) === 1, tag)
      assert.ok(dx <= left + 1e-6 && dx + horizontal * 100 >= right - 1e-6, tag)
      assert.ok(dy <= top + 1e-6 && dy + vertical * 84 >= bottom - 1e-6, tag)
    }
  }
})
