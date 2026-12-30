import { storageKey } from '../src/ui/session.ts'
// Navigate all city boards in one renderer process. Ask V8
// to collect garbage before each sample, so retained contexts can be counted.
import { boards } from '../src/maps/catalog.ts'
import { zoneFor } from '../src/maps/markers.ts'
import { launchBrowser, previewUrl as url, pageReady } from './browser.mjs'
import { strict as assert } from 'node:assert'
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
// A mounted canvas alone does not establish that its first frame arrived.
async function painted(renderer = 'worker') {
  await page
    .locator('.pawn-stage[data-renderer="' + renderer + '"]:not([data-pending]) canvas.figures')
    .first()
    .waitFor({ timeout: 10000 })
  const visible = await page.locator('canvas.figures').evaluateAll((tiles) =>
    tiles.map((canvas) => {
      const rgba = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
      let solid = 0
      for (let i = 3; i < rgba.length; i += 4) if (rgba[i] > 120) solid++
      return solid
    }),
  )
  assert.ok(visible.length && visible.every((n) => n > 250), 'Missing or empty pawn tile')
  assert.equal(page.workers().length, renderer === 'worker' ? 1 : 0, 'Unexpected live board workers')
}
const records = []
async function check(n) {
  await nextFrame()
  await cdp.send('HeapProfiler.collectGarbage')
  const { usedSize } = await cdp.send('Runtime.getHeapUsage')
  const metrics = await cdp.send('Memory.getDOMCounters')
  const contexts = await countObjects('WebGL2RenderingContext')
  records.push({
    n,
    workers: page.workers().length,
    contexts,
    heapMiB: Math.round((usedSize / 1048576) * 10) / 10,
    ...metrics,
  })
  console.log(records.at(-1))
}
const cycles = Number(process.env.STRESS_CYCLES ?? 1)
async function deploy() {
  await page.locator('.launch-game').click()
  await page.locator('.launch-page footer button').click()
  await page.locator('.blind-lock .primary').click()
  await page.getByText('一键部署').click()
  await page.locator('.blind-lock .primary').click()
  await pageReady(page)
}
try {
  await page.goto(url)
  await deploy()
  await painted()
  await check(0)
  const rounds = Number(process.env.STRESS_MAPS ?? boards.length)
  const visited = new Set()
  for (let i = 0; i < rounds * cycles; i++) {
    const id = boards[(i + 1) % boards.length].id
    const key = await page.evaluate(
      async ({ id, zone, current, recent }) => {
        const press = (selector, j = 0) => document.querySelectorAll(selector)[j].click()
        const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
        const settle = async () => {
          await frame()
          const until = performance.now() + 15000
          while (document.querySelector('#route-loading:not([hidden])')) {
            if (performance.now() > until) throw Error('Transition did not finish')
            await frame()
          }
          await frame()
        }
        press('.resign-btn')
        await settle()
        press('.dialog-foot .primary')
        await settle()
        press('.report-foot .report-home')
        await settle()
        press('.map-setting')
        await settle()
        press('[data-zone="' + zone + '"]')
        await settle()
        press('.map-label[data-map="' + id + '"]')
        await settle()
        press('.map-confirm')
        await settle()
        const board = document.querySelector('.station-setting').dataset.city
        press('.launch-game')
        await settle()
        const seats = document.querySelectorAll('.public-seats button').length
        press('.launch-page footer button')
        await settle()
        press('.blind-lock .primary')
        await settle()
        press('.blind-tools button:last-child')
        await settle()
        press('.blind-lock .primary')
        await settle()
        if (localStorage.getItem(current) || localStorage.getItem(recent))
          throw Error('Active match data was stored on disk')
        if (!document.querySelector('.action .primary.big:enabled'))
          throw Error('Expected the human player to be ready')
        if (
          !document.querySelector('.map') ||
          !document.querySelector('canvas.figures') ||
          document.querySelector('.pin image')
        )
          throw Error('Missing map or model for ' + board)
        if (document.querySelectorAll('.pin-hit').length !== seats)
          throw Error('Incomplete roster for ' + board)
        return board
      },
      { id, zone: zoneFor(id).id, current: storageKey('current'), recent: storageKey('recent') },
    )
    await painted()
    assert.equal(key, id)
    visited.add(key)
    // This test visits renderers only. It never starts the first move.
    assert.equal(await page.locator('.roll-stats').count(), 0)
    if ((i + 1) % 7 === 0 || i + 1 === rounds * cycles) await check(i + 1)
    if (errors.length) throw Error(errors[0])
  }
  assert.equal(visited.size, Math.min(rounds, boards.length))
  assert.ok(
    records.every((r) => r.contexts === 0 && r.workers === 1),
    'Inactive graphics resources retained',
  )
  // Verify the same 3D figures on browsers without transferable WebGL.
  await page.addInitScript(() =>
    Object.defineProperty(window, 'OffscreenCanvas', { value: undefined, configurable: true }),
  )
  await page.reload()
  await deploy()
  await painted('main')
  const expected = await page.locator('.pin-hit').count()
  // Even with graphics acceleration completely disabled, every visible
  // occupant has a portrait, and waiting for a mesh cannot block a turn.
  await page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
      return kind === 'webgl2' ? null : context.call(this, kind, ...rest)
    }
  })
  await page.reload()
  await deploy()
  await page.locator('.pin image').first().waitFor({ state: 'attached' })
  assert.equal(await page.locator('.pin image').count(), expected)
  assert.equal(await page.locator('.pawn-stage').count(), 0)
  assert.equal(await page.locator('.action .primary.big').isEnabled(), true)
  assert.deepEqual(errors, [])
  console.log('连续切换通过', visited.size, '个棋盘', cycles, '轮')
} finally {
  await browser.close()
}
