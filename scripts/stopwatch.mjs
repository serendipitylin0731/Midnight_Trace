// Run identical games through the visible offline interface. Report time after
// the decisions as well as the nominal animation delays. No per-turn traces.
import { launchBrowser } from './browser.mjs'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { cityBoard } from '../src/maps/catalog.ts'
import { fresh, packSession } from '../src/ui/session.ts'
import { turnDelay } from '../src/pace.ts'
const url = process.env.SMOKE_URL || pathToFileURL(resolve('地铁追逃.html')).href
const map = cityBoard('shanghai', 'full')
const games = Number(process.env.PACE_GAMES ?? 3)
const speeds = (process.env.PACE_SPEEDS ?? '1,4').split(',').map(Number)
if (!Number.isSafeInteger(games) || games < 1 || !speeds.every((s) => [1, 2, 4].includes(s)))
  throw Error('请指定正整数局数和 1、2 或 4 倍速')
const key = 'metro:2.0:current'
const browser = await launchBrowser()
const totals = speeds.map((speed) => ({ speed, turns: 0, rounds: 0, time: 0, observed: 0 }))
try {
  for (let i = 0; i < games; i++) {
    const seed = (47689 + Math.imul(i, 0x9e3779b1)) >>> 0
    const start = JSON.stringify(packSession(fresh(map, map.settings, [], seed)))
    let baseline
    for (const row of totals) {
      const errors = []
      const page = await browser.newPage({
        offline: url.startsWith('file:'),
        viewport: { width: 1366, height: 768 },
      })
      page.on('pageerror', (e) => errors.push(e.message))
      await page.addInitScript(
        ([key, game, speed]) => {
          localStorage.setItem(key, game)
          localStorage.setItem('metro:2.0:speed', String(speed))
        },
        [key, start, row.speed],
      )
      await page.goto(url)
      await page.locator('.ai-turn').first().waitFor()
      const before = await page.evaluate(() => performance.now())
      await page.locator('.outcome .match-time').waitFor({ timeout: 240000 })
      const { time, turns, rounds, outcomes, observed } = await page.evaluate(
        ([key, before]) => {
          const game = JSON.parse(localStorage.getItem(key))
          return {
            time: game.elapsedMs,
            turns: game.history.steps.length,
            rounds: game.s.round,
            outcomes: game.s.players.map((p) => [p.id, p.station, p.captured, p.escaped]),
            observed: performance.now() - before,
          }
        },
        [key, before],
      )
      assert.deepEqual(errors, [])
      assert.ok(time > 0 && turns > 0 && rounds > 0)
      assert.ok(Math.abs(observed - time) < 5000, 'Clock outside rendering tolerance')
      baseline ??= { turns, rounds, outcomes }
      assert.deepEqual({ turns, rounds, outcomes }, baseline, 'Changing speed affected decisions')
      row.time += time
      row.turns += turns
      row.rounds += rounds
      row.observed += observed
      await page.close()
    }
  }
  console.table(
    totals.map((r) => ({
      倍速: r.speed,
      局数: games,
      平均轮数: (r.rounds / games).toFixed(2),
      行动: (r.turns / games).toFixed(2),
      设定等待秒: ((r.turns * turnDelay(true, r.speed)) / games / 1000).toFixed(2),
      局内计时秒: (r.time / games / 1000).toFixed(2),
      浏览器计时秒: (r.observed / games / 1000).toFixed(2),
    })),
  )
} finally {
  await browser.close()
}
