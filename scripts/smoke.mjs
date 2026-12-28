// Exercise the shipping UI. Use SMOKE_URL for a development or preview build.
// The default run disables network access and opens the standalone HTML file.
// Playwright's ephemeral context is closed without traces, videos or snapshots.
import { launchBrowser } from './browser.mjs'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { storageKey, fresh, packSession } from '../src/ui/session.ts'
import { cityBoard } from '../src/maps/catalog.ts'
import { roll } from '../src/game/engine.ts'
const browser = await launchBrowser()
const url = process.env.SMOKE_URL || pathToFileURL(resolve('地铁追逃.html')).href
const offline = url.startsWith('file:')
const errors = []
const sizes = [
  { width: 1366, height: 768 },
  { width: 390, height: 844 },
  { width: 320, height: 600 },
]
const key = storageKey('current')
async function checkHeader(page) {
  const original = page.viewportSize()
  for (const width of [320, 391, 681, 744, 861, 941, 981, 1051, 1191, 1291, 1366, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    // Measure real CSS with the smallest through largest turn order.
    const failures = await page.locator('header').evaluate((original) => {
      const top = original.cloneNode(true)
      top.style.visibility = 'hidden'
      const order = top.querySelector('.order')
      const [a, b] = order.children
      const issues = []
      document.body.append(top)
      for (let i = 5; i <= 11; i++) {
        order.replaceChildren(...Array.from({ length: i }, (_, k) => (k ? b : a).cloneNode(true)))
        order.classList.toggle('many', i > 5)
        const parts = ['.brand', '.city', '.timeline', 'nav'].map((q) =>
          top.querySelector(q).getBoundingClientRect(),
        )
        if (parts.some((rect, k) => rect.right > innerWidth - 2 || (k && rect.left < parts[k - 1].right + 2)))
          issues.push(i)
      }
      top.remove()
      return issues
    })
    assert.deepEqual(failures, [], 'Top navigation overlap at width ' + width)
  }
  await page.setViewportSize(original)
}
async function checkCamera(page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 3 })
  const metrics = async () =>
    page.evaluate(() => {
      const scene = document.querySelector('svg.map>g')
      const m = scene.getScreenCTM()
      const rect = scene.closest('.board').getBoundingClientRect()
      const x = rect.x + rect.width / 2,
        y = rect.y + rect.height / 2
      const anchor = new DOMPoint(x, y).matrixTransform(m.inverse())
      return { x, y, z: m.a, x0: anchor.x, y0: anchor.y, paused: scene.parentNode.animationsPaused() }
    })
  const settle = async () => {
    await page.waitForTimeout(200)
    await page.waitForSelector('.camera-layer.moving', { state: 'detached' })
    const p = await metrics()
    assert.ok(!p.paused)
    return p
  }
  const start = await metrics(),
    { x, y } = start
  const gesture = (type, delta = 0) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: delta
        ? [
            { x: x - delta, y, id: 1 },
            { x: x + delta, y, id: 2 },
          ]
        : [],
    })
  await gesture('touchStart', 45)
  await gesture('touchMove', 53)
  await gesture('touchMove', 68)
  await gesture('touchMove', 73)
  await gesture('touchEnd')
  const end = await settle()
  assert.ok(end.z > start.z * 1.2)
  assert.ok(Math.abs(end.x0 - start.x0) < 1 && Math.abs(end.y0 - start.y0) < 1)
  await gesture('touchStart', 52)
  await gesture('touchMove', 43)
  await gesture('touchCancel')
  const cancel = await settle()
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 45, y + 35, { steps: 4 })
  await page.mouse.up()
  const drag = await settle()
  assert.ok(Math.abs((cancel.x0 - drag.x0) * drag.z - 45) < 1)
  assert.ok(Math.abs((cancel.y0 - drag.y0) * drag.z - 35) < 1)
  await page.mouse.move(x, y)
  await page.mouse.wheel(0, 120)
  const wheel = await settle()
  assert.ok(wheel.z < drag.z)
  await page.getByLabel('定位我的角色').first().click()
  const target = await settle()
  const actor = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).s.players[0].station, key)
  await page.mouse.click(target.x, target.y)
  assert.ok((await page.locator('.station-pop').first().innerText()).includes(actor))
  await page.keyboard.press('Escape')
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false })
  await cdp.detach()
  const tapZoom = (name) =>
    page.getByRole('button', { name, exact: true }).evaluate(async (button) => {
      button.click()
      // Wait for React to commit the new projection but inspect the actual
      // animation in the browser before the next frame is painted.
      await new Promise((resolve) => requestAnimationFrame(resolve))
      const layer = document.querySelector('.camera-layer')
      const actions = layer.getAnimations()
      await Promise.all(actions.map((a) => a.finished))
      return actions.length
    })
  const preference = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  assert.equal(await tapZoom('放大'), 0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  assert.equal(await tapZoom('缩小'), 1)
  await page.emulateMedia({ reducedMotion: preference ? 'reduce' : 'no-preference' })
  const restored = await metrics()
  assert.ok(Math.abs(restored.z - target.z) < 0.001)
  assert.ok(Math.abs(restored.x0 - target.x0) < 1 && Math.abs(restored.y0 - target.y0) < 1)
}

const observe = (page) => {
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (offline && /^https?:/.test(r.url())) errors.push('Unexpected external resource ' + r.url())
  })
  page.setDefaultTimeout(12000)
}
const status = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)
const click = (page, name) => page.getByText(name, { exact: true }).first().click()
async function fits(page, selector) {
  const ok = await page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const r = el.getBoundingClientRect()
      return (
        r.width > 0 &&
        r.left >= -1 &&
        r.right <= innerWidth + 1 &&
        r.top >= -1 &&
        r.bottom <= innerHeight + 1 &&
        document.body.scrollWidth <= innerWidth + 1
      )
    })
  assert.ok(ok, selector + ' outside ' + page.viewportSize().width + 'px')
}
async function graphics(page, selector) {
  const valid = await page.locator(selector).evaluateAll(async (nodes) => {
    const sources = new Set(
      nodes.map((n) => getComputedStyle(n).backgroundImage.match(/^url\("([^"]+)"\)/)?.[1]),
    )
    for (const src of sources) {
      if (!src) return false
      const img = new Image()
      img.src = src
      await img.decode()
      if (img.naturalWidth < 150 || img.naturalHeight < 150) return false
    }
    return sources.size
  })
  assert.ok(valid, 'Missing images for ' + selector)
  return valid
}
async function counterFixture(page) {
  // Runner's stored footprint must stay independent of subsequent reports.
  const m = cityBoard('shanghai')
  const g = fresh(m, m.settings, ['runner1'], 2702)
  const s = g.s
  s.round = 5
  const saved = { round: 2, kind: 'line', line: '2', center: '人民广场', radius: 3 }
  s.intel.intercepted = saved
  s.intel.reports = [
    { ...saved, count: 3, cost: 6, hunterId: 'hunter1', mixed: true },
    {
      round: 4,
      kind: 'focus',
      center: '花桥',
      radius: 76,
      hunterId: 'hunter2',
      count: 2,
      cost: 3,
      heat: true,
    },
  ]
  s.intel.echoes = [{ station: '南京东路', through: 6, path: ['陆家嘴'], kind: 'ghost' }]
  await page.addInitScript(
    ([k, data]) => {
      if (sessionStorage.getItem('counter')) return
      sessionStorage.setItem('counter', '1')
      localStorage.setItem(k, JSON.stringify(data))
    },
    [key, packSession(g)],
  )
  await page.reload()
  await page.locator('.vision-bar').click()
  await fits(page, '.dialog')
  const text = await page.locator('.scan-controls').innerText()
  assert.match(text, /第 2 轮 · 线路监听/)
  assert.match(text, /幽灵乘客/)
  assert.match(text, /下一站 陆家嘴/)
  assert.doesNotMatch(text, /花桥|个信号|含假信号|热源|全队情报/)
  assert.equal(await page.locator('.scan-room .sweep-preview').count(), 0)
  assert.equal(await page.locator('.sweep-kinds').count(), 0)
  await page.locator('.intel-log button').click()
  assert.match(await page.locator('.scope-footer').innerText(), /南京东路/)
  await page.locator('.scan-coverage summary').click()
  assert.equal(await page.locator('.scan-coverage button').count(), 7)
  assert.equal(await page.locator('.listen-section li').count(), 7)
}
async function reportFixture(page, listen) {
  // A stationary test frame, no other seat can run. One cloaked runner and
  // one decoy at the center make a useful privacy check.
  const m = cityBoard('shanghai')
  const g = fresh(m, m.settings, ['hunter1', 'hunter2'], 2702)
  const s = g.s
  s.round = 2
  s.turn = s.settings.runners
  s.intel.energy = 7
  s.players[s.turn].station = '陆家嘴'
  s.players[0].station = '人民广场'
  s.players[1].station = '花桥'
  s.players[2].station = '南京东路'
  s.players[2].hidden = true
  s.intel.echoes.push({ station: '人民广场', through: 2, kind: 'decoy', path: [] })
  g.s = roll(s)
  // Install after pagehide. The current player's timer persists its final value
  // during unload, so changing localStorage in the old document would race it.
  await page.addInitScript(
    ([k, data]) => {
      if (sessionStorage.getItem('installed')) return
      sessionStorage.setItem('installed', '1')
      localStorage.setItem(k, JSON.stringify(data))
    },
    [key, packSession(g)],
  )
  await page.reload()
  await click(page, '进入我的回合')
  assert.equal((await status(page)).viewer, 'hunter1')
  await page.locator('.probe').click()
  await page.locator('.near-report summary').click()
  assert.match(await page.locator('.near-report').innerText(), /1 站有信号/)
  assert.match(await page.locator('.near-report [data-contact=true]').innerText(), /人民广场/)
  assert.doesNotMatch(await page.locator('.near-report').innerText(), /假人位于|隐身者位于/)
  await page.getByLabel('查找站点').fill('花桥')
  await page.getByLabel('查找站点').press('Enter')
  assert.match(await page.locator('.range-picker').innerText(), /超出投放范围/)
  assert.ok(await page.locator('.scan-commit .primary').isDisabled())
  assert.equal(await page.locator('.sweep-preview').count(), 0)
  await page.getByLabel('查找站点').fill('人民广场')
  await page.getByLabel('查找站点').press('Enter')
  await fits(page, '.dialog')
  assert.match(await page.locator('.scope-footer').innerText(), /人民广场/)
  await page.locator('.sweep-kinds button').last().click()
  await page.getByLabel('监听线路').selectOption('2')
  assert.match(await page.locator('.scope-footer').innerText(), /2 *号线/)
  assert.equal(await page.locator('.listen-preview').count(), 1)
  assert.equal(await page.locator('.listen-section li').count(), 7)
  assert.equal(await page.locator('.listen-section li[aria-current]').innerText(), '人民广场')
  await page.locator('.scan-commit .primary').click()
  assert.match(await page.locator('.scan-commit').innerText(), /7 站/)
  await page.getByLabel('查找站点').fill('龙阳路')
  await page.getByLabel('查找站点').press('Enter')
  await page.getByLabel('监听线路').selectOption('磁浮')
  assert.equal(await page.locator('.listen-preview').count(), 0)
  assert.ok(await page.locator('.scan-commit .primary').isDisabled())
  assert.equal((await status(page)).s.intel.energy, 7)
  await page.getByLabel('查找站点').fill('人民广场')
  await page.getByLabel('查找站点').press('Enter')
  await page.locator('.sweep-kinds button').first().click()
  assert.equal(await page.locator('.scan-room .sweep-preview').count(), 1)
  await page.locator('.scan-commit .primary').press('Enter')
  assert.equal(await page.locator('.scan-commit .secondary:focus').count(), 1)
  await page.keyboard.press('Enter')
  assert.equal(await page.locator('.scan-commit .primary:focus').count(), 1)
  assert.equal((await status(page)).s.intel.reports.length, 0)
  if (listen) {
    await page.locator('.sweep-kinds button').last().click()
    await page.getByLabel('监听线路').selectOption('2')
  }
  await page.locator('.scan-commit .primary').click()
  await page.locator('.scan-commit .primary').click()
  await page.locator('.scan-receipt').waitFor()
  assert.equal(await page.locator('.scan-receipt strong').innerText(), '2')
  if (listen) assert.match(await page.locator('.scan-receipt h3').innerText(), /浦东南路 至 江苏路 · 7 站/)
  assert.equal(await page.locator('.game').count(), 0)
  const read = await status(page)
  assert.equal(read.s.turn, 4)
  assert.equal(read.s.intel.energy, listen ? 1 : 4)
  assert.equal(read.s.intel.reports[0].kind, listen ? 'line' : 'focus')
  assert.equal(read.s.intel.next, 4)
  assert.equal(read.history.steps[0].scan, 0)
  assert.equal(read.s.intel.reports[0].runnerId, undefined)
  assert.equal(read.s.intel.reports[0].debrief, undefined)
  assert.deepEqual(read.history.steps[0].debrief, { visible: 1, cloaked: 1, decoys: 1 })
  assert.equal(await page.locator('.replay-breakdown').count(), 0)
  await page.locator('.scan-receipt .primary').click()
  assert.doesNotMatch(await page.locator('body').innerText(), /信号|人民广场/)
  await page.reload()
  await click(page, '进入我的回合')
  await page.locator('.intel-open').click()
  assert.ok(await page.locator('.scan-commit .primary').isDisabled())
  await page.locator('.intel-log button').click()
  assert.match(await page.locator('.scan-old').innerText(), /2 个信号/)
  if (listen) {
    assert.match(await page.locator('.intel-log button').innerText(), /2 号线监听/)
    assert.equal(await page.locator('.scan-old .listen-section li').count(), 7)
    assert.equal(await page.locator('.listen-preview').count(), 1)
  }
  assert.doesNotMatch(await page.locator('.scan-room').innerText(), /赛后还原|隐身 1 人|假信号 1 个/)
  // Render that same recorded action in a completed save, without taking
  // another turn. Only the post-match replay may render the breakdown.
  read.s.phase = 'end'
  read.s.winner = 'hunter'
  read.s.round = read.s.settings.rounds
  read.s.intel.echoes = []
  read.history.origins = read.s.players.map((p) => p.station)
  await page.addInitScript(
    ([k, data]) => {
      if (sessionStorage.getItem('review')) return
      sessionStorage.setItem('review', '1')
      localStorage.setItem(k, JSON.stringify(data))
    },
    [key, read],
  )
  await page.reload()
  await page.locator('.review-btn').click()
  assert.match(await page.locator('.replay-breakdown').innerText(), /隐身 1 人/)
  assert.match(await page.locator('.replay-breakdown').innerText(), /假信号 1 个/)
  assert.ok((await page.locator('.replay-scan circle').count()) > 1)
  if (listen) {
    assert.equal(await page.locator('.replay-scan circle').count(), 7)
    assert.equal(await page.locator('.replay-scan path').count(), 1)
    assert.match(await page.locator('.replay-leg').innerText(), /2 号线监听 .*覆盖 7 站/)
  }
}
async function blindPick(page, phone) {
  const q = (selector) => page.locator(selector)
  await q('.launch-game').click()
  await fits(page, '.setup-foot .primary')
  assert.equal(await q('.city-options button').count(), 21)
  await q('.city-filters button').nth(1).click()
  assert.equal(await q('.city-options button').count(), 5)
  assert.match(await q('.city-signature').innerText(), /三角突围/)
  assert.doesNotMatch(await q('.city-signature').innerText(), /石家庄/)
  await q('.preset-tabs button').last().click()
  assert.match(await q('.city-facts').innerText(), /3 \/ 6 \/ 12 站/)
  assert.equal(await q('.params select').count(), 0)
  await q('.preset-tabs button').nth(1).click()
  assert.ok(await page.getByLabel('3 名逃方').isDisabled())
  assert.ok(await page.getByLabel('4 名追方').isDisabled())
  assert.equal(await q('.public-seats button').count(), 5)
  await q('.preset-tabs button').first().click()
  await q('.city-filters button').first().click()
  await q('.city-options button').first().click()
  assert.match(await q('.city-signature').innerText(), /浦江纵横/)
  assert.equal(await q('.mode-options').count(), 0)
  await q('.preset-tabs button').nth(1).click()
  await click(page, '同屏轮流')
  await page.getByLabel('2 名逃方').click()
  await page.getByLabel('7 名追方').click()
  assert.match(await q('.count-warning').innerText(), /挑战组合/)
  assert.match(await q('.count-advice').innerText(), /1 人平局/)
  assert.equal(await q('.public-seats [aria-pressed=true]').count(), 9)
  await q('.count-warning button').click()
  assert.equal(await q('.public-seats button').count(), 5)
  await page.getByLabel('4 名逃方').click()
  assert.ok(await page.getByLabel('4 名追方').isDisabled())
  assert.equal(await page.getByLabel('5 名追方').getAttribute('aria-pressed'), 'true')
  await page.getByLabel('7 名追方').click()
  assert.match(await q('.count-advice').innerText(), /3 人获胜，2 人平局/)
  assert.equal(await q('.public-seats [aria-pressed=true]').count(), 11)
  await page.getByLabel('3 名逃方').click()
  await page.getByLabel('5 名追方').click()
  assert.equal(await q('.count-warning').count(), 0)
  assert.equal(await q('.public-seats .face').count(), 0)
  assert.equal(await q('.public-seats [aria-pressed=true]').count(), 8)
  await q('.preset-tabs button').last().click()
  assert.equal(await q('.params select').count(), 0)
  assert.match(await q('.city-facts').innerText(), /22 轮/)
  await q('.seed-pick input').fill('17423')
  await q('.setup-foot .primary').click()
  for (const side of ['runner', 'hunter', 'runner', 'hunter']) {
    const which = side === 'runner' ? '逃跑者' : '追踪者'
    await q('.private-curtain').waitFor()
    assert.ok((await q('.handover').innerText()).includes(which))
    assert.equal(await q('.blind-seat,.portrait,.pin,.blind-list').count(), 0)
    assert.equal(await status(page), null)
    await q('.private-curtain .primary').click()
    await q('.blind-room').waitFor()
    assert.equal(await q('.blind-seat').count(), side === 'runner' ? 3 : 5)
    assert.ok(
      await q('.blind-seat').evaluateAll(
        (seats, side) => seats.every((x) => x.ariaLabel.startsWith(side)),
        side,
      ),
    )
    if (await q('.blind-room.planning').count()) {
      assert.ok(await q('.blind-lock .primary').isDisabled())
      if (side === 'runner') {
        await page.getByLabel('查找站点').fill('人民广场')
        await page.getByLabel('查找站点').press('Enter')
        await q('.birth-site .secondary').click()
        assert.match(await q('.assigned').first().innerText(), /人民广场/)
        await page.getByLabel('查找站点').fill('人民广场')
        await page.getByLabel('查找站点').press('Enter')
        assert.ok(await q('.birth-site .secondary').isDisabled())
      }
      await click(page, '一键部署')
      assert.equal(await q('.assigned').getByText('待选出生站').count(), 0)
    } else {
      await q('.blind-seat').first().click()
      assert.equal(await q('.cast-grid button').count(), 25)
      assert.equal(await q('.ability-options button').count(), 5)
      assert.equal(await q('.cast-grid button:enabled').count(), side === 'runner' ? 5 : 8)
      assert.equal(await q('.ability-options button:disabled').count(), 4)
      await graphics(page, '.cast-grid .face')
      if (!phone) {
        await q('.cast-grid button:enabled').last().click()
        assert.ok(await q('.ability-options button').last().isDisabled())
        await q('.ability-options button').first().click()
      }
      await q('.dialog-foot .primary').click()
      await click(page, '联动编排')
      assert.equal(await q('.tactics-tools .segments').count(), 0)
      await q('.dialog-head .icon-btn').last().click()
    }
    await q('.blind-lock .primary').click()
  }
  await click(page, '进入我的回合')
  await q('canvas.figures').first().waitFor()
  const initial = await status(page)
  assert.equal(initial.humans.length, 8)
  assert.equal(initial.s.map, undefined)
  assert.equal(initial.s.intel.reports.length, 0)
  assert.equal(initial.s.meetings.length, 17)
  assert.equal(initial.s.players.length, 8)
  if (!phone) assert.equal(initial.s.players[0].ability, initial.s.players[0].role)
  assert.equal(await q('.pin-hit').count(), 8)
  assert.equal(await q('.pin image').count(), 0)
  assert.ok(await q('.meeting-mark').count())
  assert.ok((await q('.mini-overview').textContent()).includes('465'))
  assert.ok(await q('header img').evaluate((i) => i.naturalWidth > 0))
  if (!phone) {
    await checkHeader(page)
    await checkCamera(page)
  }
  await q('.mission').click()
  assert.match(await q('.origin').innerText(), /联络站/)
  await q('.dialog-head .icon-btn').last().click()
  await q('.big').click()
  await q('.roll-stats').waitFor()
  assert.equal((await status(page)).s.phase, 'move')
  await page.reload()
  assert.equal(await q('.panel').count(), 0)
  await click(page, '进入我的回合')
  await q('.roll-stats').waitFor()
  await graphics(page, '.inventory [data-tile]')
  assert.equal((await status(page)).s.turn, 0)
}
try {
  for (const size of sizes) {
    const page = await browser.newPage({ offline, viewport: size, reducedMotion: 'reduce' })
    observe(page)
    await page.goto(url)
    await page.locator('.terminal-art').evaluate((i) => i.decode())
    await fits(page, '.terminal')
    await fits(page, '.launch-game')
    assert.ok(
      await page.locator('.terminal').evaluate((el) => el.getBoundingClientRect().height === innerHeight),
    )
    assert.equal(await status(page), null)
    await click(page, '玩法指南')
    await click(page, '道具')
    assert.equal(await page.locator('.book-item').count(), 62)
    assert.equal(await graphics(page, '.book-item [data-tile]'), 6)
    await click(page, '练习')
    await page.locator('.trial-nav button').nth(1).click()
    await click(page, '开启隐身')
    await click(page, '放置假人')
    await click(page, '确认扫描')
    assert.match(await page.locator('.trial-signals').innerText(), /1 个信号/)
    await page.locator('.dialog-head .icon-btn').last().click()
    await blindPick(page, size.width < 700)
    await reportFixture(page, size.width !== 320)
    await counterFixture(page)
    await page.close()
    console.log('Passed', size.width, size.height)
    assert.deepEqual(errors, [])
  }
} finally {
  await browser.close()
}
