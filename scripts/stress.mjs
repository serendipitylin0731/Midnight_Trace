import { storageKey } from '../src/ui/session.ts'
// Navigate all city boards in one renderer process. Ask V8
// to collect garbage before each sample, so retained contexts can be counted.
import { boards } from '../src/maps/catalog.ts'
import { launchBrowser } from './browser.mjs'
import { strict as assert } from 'node:assert'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const url = process.env.SMOKE_URL || pathToFileURL(resolve('地铁追逃.html')).href
const browser = await launchBrowser()
const page = await browser.newPage({
  offline: url.startsWith('file:'),
  viewport: { width: 1280, height: 768 },
  reducedMotion: 'reduce',
})
const cdp = await page.context().newCDPSession(page)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error' || m.text().includes('Too many active WebGL contexts'))
    errors.push(m.text().slice(0, 180))
})
const nextFrame = () =>
  page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
async function countObjects(name) {
  const group = 'metro'
  try {
    const { result } = await cdp.send('Runtime.evaluate', {
      expression: name + '.prototype',
      objectGroup: group,
    })
    const { objects } = await cdp.send('Runtime.queryObjects', {
      prototypeObjectId: result.objectId,
      objectGroup: group,
    })
    const response = await cdp.send('Runtime.callFunctionOn', {
      objectId: objects.objectId,
      functionDeclaration: 'function(){return this.length}',
      returnByValue: true,
    })
    return response.result.value
  } finally {
    await cdp.send('Runtime.releaseObjectGroup', { objectGroup: group })
  }
}
const records = []
async function check(n) {
  await nextFrame()
  await cdp.send('HeapProfiler.collectGarbage')
  const { usedSize } = await cdp.send('Runtime.getHeapUsage')
  const metrics = await cdp.send('Memory.getDOMCounters')
  const contexts = await countObjects('WebGL2RenderingContext')
  records.push({ n, contexts, heapMiB: Math.round((usedSize / 1048576) * 10) / 10, ...metrics })
  console.log(records.at(-1))
}
const cycles = Number(process.env.STRESS_CYCLES ?? 1)
try {
  await page.goto(url)
  await page.locator('.launch-game').click()
  await page.locator('.setup-foot .primary').click()
  await page.locator('.blind-lock .primary').click()
  await page.getByText('一键部署').click()
  await page.locator('.blind-lock .primary').click()
  await page.locator('canvas.figures').first().waitFor()
  await check(0)
  const rounds = Number(process.env.STRESS_MAPS ?? boards.length)
  const visited = new Set()
  for (let i = 0; i < rounds * cycles; i++) {
    const key = await page.evaluate(
      async ({ i, current, recent }) => {
        const press = (selector, j = 0) => document.querySelectorAll(selector)[j].click()
        const settle = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))
        press('.new-btn')
        await settle()
        press('.city-options button', (i + 1) % document.querySelectorAll('.city-options button').length)
        await settle()
        press('.setup-foot .primary')
        await settle()
        press('.blind-lock .primary')
        await settle()
        press('.blind-tools button:last-child')
        await settle()
        press('.blind-lock .primary')
        await settle()
        const v = JSON.parse(localStorage.getItem(current))
        const slots = JSON.parse(localStorage.getItem(recent) ?? '[]')
        if (
          slots.length ||
          v.s.turn !== 0 ||
          v.s.phase !== 'roll' ||
          v.s.map ||
          !v.humans.includes('runner1')
        )
          throw Error('Unexpected save size')
        if (
          !document.querySelector('.map') ||
          !document.querySelector('canvas.figures') ||
          document.querySelector('.pin image')
        )
          throw Error('Missing map or model for ' + v.board)
        if (document.querySelectorAll('.pin-hit').length !== v.s.players.length)
          throw Error('Incomplete roster for ' + v.board)
        return v.board
      },
      { i, current: storageKey('current'), recent: storageKey('recent') },
    )
    visited.add(key)
    // This test visits renderers only. It never starts the first move.
    assert.equal(await page.locator('.roll-stats').count(), 0)
    if ((i + 1) % 7 === 0 || i + 1 === rounds * cycles) await check(i + 1)
    if (errors.length) throw Error(errors[0])
  }
  assert.equal(visited.size, Math.min(rounds, boards.length))
  assert.deepEqual(errors, [])
  assert.ok(records.at(-1).contexts <= 4, 'Inactive WebGL contexts retained')
  console.log('连续切换通过', visited.size, '个棋盘', cycles, '轮')
} finally {
  await browser.close()
}
