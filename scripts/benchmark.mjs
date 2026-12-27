// Frame timing on real games, using the same UI as the offline edition.
// Nothing from this benchmark is written to the player's browser profile.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { launchBrowser } from './browser.mjs'
import { cityBoard } from '../src/maps/catalog.ts'
import { fresh } from '../src/ui/session.ts'
import { createAgents, takeTurn } from '../src/game/ai.ts'
import { recordTrip } from '../src/ui/review.ts'
import { incidents } from '../src/game/operations.ts'

const url = process.env.SMOKE_URL || pathToFileURL(resolve('地铁追逃.html')).href
const browser = await launchBrowser()
const map = cityBoard('shanghai', 'full')
const key = 'metro:2.0:current'
function opening(id) {
  for (let k = 0; k < 4096; k++) {
    const game = fresh(map, map.settings, ['runner1'], 43771 + k)
    if (!id) return game
    if (game.s.ops.next?.id !== id) continue
    const bots = createAgents(game.s)
    while (!game.s.winner && game.s.round === 1) {
      const { next, step } = takeTurn(game.s, bots[game.s.players[game.s.turn].id])
      game.history = recordTrip(game.history, game.s, next, step)
      game.s = next
    }
    if (game.s.turn === 0 && game.s.round === 2 && game.s.ops.now?.id === id) return game
  }
  throw new Error('No suitable opening')
}

async function measure(page, kind) {
  if (kind === 'drag') await page.mouse.down()
  const results = await page.evaluate(async (kind) => {
    const svg = document.querySelector('svg.map')
    const times = []
    const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(performance.now())))
    let last = await frame()
    const frames = kind === 'idle' ? 96 : kind === 'drag' ? 64 : 30
    for (let i = 0; i < frames; i++) {
      if (kind === 'drag')
        svg.dispatchEvent(
          new PointerEvent('pointermove', {
            pointerType: 'mouse',
            buttons: 1,
            pointerId: window.pointer,
            clientX: 543 + Math.sin(i * 0.125) * 225,
            clientY: 390 + Math.sin(i * 0.19) * 90,
            bubbles: true,
          }),
        )
      if (kind === 'zoom')
        svg.dispatchEvent(
          new WheelEvent('wheel', {
            bubbles: true,
            cancelable: true,
            clientX: 543,
            clientY: 390,
            deltaY: i % 6 >= 3 ? 100 : -100,
          }),
        )
      const now = await frame()
      if (i >= 3) times.push(now - last)
      last = now
    }
    times.sort((a, b) => a - b)
    return {
      fps: +((1000 * times.length) / times.reduce((a, b) => a + b)).toFixed(1),
      p90: +times[Math.floor(0.9 * times.length)].toFixed(1),
      long: times.filter((x) => x > 60).length,
    }
  }, kind)
  if (kind === 'drag') await page.mouse.up()
  await page.waitForTimeout(280)
  return results
}
const rows = []
try {
  for (const id of [null, 'first', 'festival', 'fog', 'gates', 'net']) {
    const game = opening(id)
    const save = JSON.stringify({ ...game, s: { ...game.s, map: undefined } })
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      offline: url.startsWith('file:'),
      reducedMotion: 'no-preference',
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [key, save])
    await page.goto(url)
    await page.locator('canvas.figures').first().waitFor({ timeout: 10000 })
    if (id) await page.locator('.atmosphere').waitFor({ state: 'attached', timeout: 10000 })
    await page.waitForTimeout(760)
    await page.evaluate(() => {
      document
        .querySelector('.board .map')
        .addEventListener('pointerdown', (e) => (window.pointer = e.pointerId))
    })
    const before = await page.evaluate((key) => localStorage.getItem(key), key)
    assert.equal(JSON.parse(before).seed, game.seed)
    await page.mouse.move(543, 390)
    const row = { scene: id ? incidents[id][0] : '首轮', seed: game.seed }
    for (const kind of ['idle', 'drag', 'zoom']) {
      const result = await measure(page, kind)
      row[kind + ' FPS'] = result.fps
      row[kind + ' P90 ms'] = result.p90
      row[kind + ' >60 ms'] = result.long
    }
    assert.equal(await page.evaluate((key) => localStorage.getItem(key), key), before)
    assert.deepEqual(errors, [])
    await page.close()
    rows.push(row)
  }
  console.table(rows)
} finally {
  await browser.close()
}
