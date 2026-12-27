// Navigate all city and rule combinations in one renderer process. Ask V8
// to collect garbage before each sample, so retained contexts can be counted.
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
  await page.locator('canvas.figures').first().waitFor()
  await check(0)
  const rounds = Number(process.env.STRESS_MAPS ?? 80)
  const visited = new Set()
  for (let i = 0; i < rounds * cycles; i++) {
    const key = await page.evaluate(async (i) => {
      const press = (selector, j = 0) => document.querySelectorAll(selector)[j].click()
      const settle = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))
      press('.new-btn')
      await settle()
      press('.mode-options button', Math.floor(i / 16) % 5)
      await settle()
      press('.city-options button', (i + 1) % 16)
      await settle()
      press('.setup-foot .primary')
      await settle()
      const v = JSON.parse(localStorage.getItem('metro:2.0:current'))
      const slots = JSON.parse(localStorage.getItem('metro:2.0:recent') ?? '[]')
      if (slots.length > 3 || v.s.map) throw Error('Unexpected save size')
      if (
        !document.querySelector('.map') ||
        !document.querySelector('canvas.figures') ||
        document.querySelector('.pin image')
      )
        throw Error('Missing map or model for ' + v.board)
      if (document.querySelectorAll('.pin-hit').length !== v.s.players.length)
        throw Error('Incomplete roster for ' + v.board)
      return v.board
    }, i)
    visited.add(key)
    if (i % 8 === 0) {
      await page.locator('.big').click()
      await page.locator('.roll-stats').waitFor()
    }
    if ((i + 1) % 16 === 0 || i + 1 === rounds * cycles) await check(i + 1)
    if (errors.length) throw Error(errors[0])
  }
  assert.equal(visited.size, Math.min(rounds, 80))
  assert.deepEqual(errors, [])
  assert.ok(records.at(-1).contexts <= 4, 'Inactive WebGL contexts retained')
  console.log('连续切换通过', visited.size, '个棋盘', cycles, '轮')
} finally {
  await browser.close()
}
