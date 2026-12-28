// Exercise the shipping UI. Use SMOKE_URL for a development or preview build.
// The default run disables network access and opens the standalone HTML file.
// Playwright's ephemeral context is closed without traces, videos or snapshots.
import { launchBrowser } from './browser.mjs'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const browser = await launchBrowser()
const url = process.env.SMOKE_URL || pathToFileURL(resolve('地铁追逃.html')).href
const offline = url.startsWith('file:')
const errors = []
const sizes = [
  { width: 1366, height: 768 },
  { width: 390, height: 844 },
  { width: 320, height: 600 },
]
const key = 'metro:2.0:current'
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
try {
  const context = await browser.newContext({ offline, viewport: sizes[0], reducedMotion: 'reduce' })
  const page = await context.newPage()
  observe(page)
  const get = (s) => page.locator(s)
  const click = async (s, i = 0) => get(s).nth(i).click()
  const name = (value) => page.getByText(value, { exact: true }).first().click()
  const status = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)
  const load = async () => {
    await page.goto(url)
    await get('.role-title').waitFor()
  }
  const escape = () => page.keyboard.press('Escape')
  const tab = (i) => click('.preset-tabs button', i)
  const open = async () => {
    await click('.new-btn')
    await get('.setup-foot').waitFor()
  }
  const start = async () => {
    await click('.setup-foot .primary')
    await get('.setup-foot').waitFor({ state: 'detached' })
  }
  const ready = async () => {
    await click('.big')
    await get('.roll-stats').waitFor()
  }
  const pause = async () => {
    await click('.ai-turn [aria-label="暂停"]')
    await get('.ai-turn [aria-label="继续"]').waitFor()
  }
  const fits = async (s) => {
    const box = await get(s).first().boundingBox()
    const { width, height } = page.viewportSize()
    assert.ok(
      box && box.x >= -1 && box.x + box.width <= width + 1 && box.y >= -1 && box.y + box.height <= height + 1,
      s + ' is off screen: ' + JSON.stringify(box),
    )
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width)
  }
  await load()
  const initial = await status()
  assert.equal(initial.board, 'shanghai-full')
  assert.equal(initial.s.players.length, 8)
  assert.equal(initial.s.map, undefined)
  assert.equal(initial.s.settings.vision, undefined)
  assert.equal(await get('header .portrait').count(), 8)
  assert.ok(await get('.pawn-name.own').count())
  assert.ok((await get('.mini-overview').textContent()).includes('465'))
  assert.ok(await get('header img').evaluate((i) => i.naturalWidth > 0))
  await get('canvas.figures').first().waitFor()
  if (offline) {
    assert.ok(await page.evaluate(() => Object.values(window.metroImages).some((v) => v.startsWith('blob:'))))
    assert.ok(
      await get('.portrait')
        .first()
        .evaluate((n) => n.style.cssText.length < 400),
    )
  }
  await checkHeader(page)
  await checkCamera(page)
  await click('.layer-trigger')
  await click('.directory-trigger')
  const directoryQuery = get('.directory-search input')
  await directoryQuery.fill('花桥')
  assert.equal(await get('.directory-menu button').count(), 1)
  assert.match(await get('.route-anchor .route-locate').innerText(), /花桥/)
  await click('.reverse-route')
  assert.match(await get('.directory-stop').first().innerText(), /花桥/)
  await click('[aria-label^="徐家汇换乘9"]')
  assert.match(await get('.directory-title').innerText(), /9/)
  assert.match(await get('.route-anchor .route-locate').innerText(), /徐家汇/)
  await click('.return-route')
  await click('[aria-label="定位花桥"]')
  assert.match(await get('.station-pop').innerText(), /花桥/)
  await click('[aria-label="关闭站点"]')
  assert.deepEqual(await status(), initial)
  await click('.sound-btn')
  assert.equal(await get('.record-sleeve.spinning').count(), 0)
  await click('.song-toggle')
  await get('.record-sleeve.spinning').waitFor()
  await get('#bgm').fill('24')
  await click('.fx-toggle')
  assert.equal(await get('.fx-toggle').getAttribute('aria-checked'), 'false')
  assert.equal(await get('.record-sleeve.spinning').count(), 1)
  await click('.song-toggle')
  await get('.record-sleeve.spinning').waitFor({ state: 'detached' })
  await click('.fx-toggle')
  await escape()
  await click('[aria-label="城市护照"]')
  await click('.book-switch button', 2)
  assert.equal(await get('.job-list button').count(), 16)
  await click('.job-intro button', 1)
  await click('.job-list button', 2)
  assert.match(await get('.job-strip').textContent(), /京城调度/)
  assert.match(await get('.preset-info').textContent(), /北京 · 换乘狂潮/)
  await tab(1)
  assert.match(await get('.setup-heading .on').first().textContent(), /我来追/)
  await escape()
  assert.deepEqual(await status(), initial)
  await click('.mission')
  assert.match(await get('.job-progress').textContent(), /亲自撤离/)
  await click('.destinations button')
  await get('.trip').waitFor()
  await click('.trip .mini')
  await click('.find-btn')
  await get('.search-stations input').fill('滴水湖')
  await get('.search-stations input').press('Enter')
  await name('规划到此站的路线')
  await get('.trip').waitFor()
  assert.ok((await get('.trip').textContent()).includes('滴水湖'))
  await click('.trip .mini')
  await click('.guide-btn')
  const illustrated = []
  for (const [index, selector, n] of [
    [2, '.book-role', 50],
    [3, '.book-record', 30],
    [4, '.book-item', 52],
    [5, '.book-record', 68],
  ]) {
    await click('.guide-tabs button', index)
    const found = await get(selector).count()
    assert.ok(found === n, 'Guide tab ' + index + ' has ' + found + ' entries')
    if (index === 4 || index === 5) {
      const cells = await get(selector + ' .painted-icon').evaluateAll(async (icons) => {
        const sheets = new Map()
        const frames = []
        for (const icon of icons) {
          const style = getComputedStyle(icon)
          const url = style.backgroundImage.match(/^url\("(.*)"\)$/)?.[1]
          if (!url) throw Error('No art for ' + icon.dataset.tile)
          if (!sheets.has(url)) {
            const img = new Image()
            img.src = url
            await img.decode()
            if (img.naturalWidth * 3 !== img.naturalHeight * 4) throw Error('Wrong sprite proportions')
            sheets.set(url, img)
          }
          const w = icon.clientWidth
          if (w < 36 || w !== icon.clientHeight) throw Error('Distorted tile ' + icon.dataset.tile)
          frames.push([Number(icon.dataset.tile), url + ' ' + style.backgroundPosition])
        }
        return frames
      })
      assert.equal(cells.length, index === 4 ? 52 : 20)
      illustrated.push(...cells)
    }
  }
  assert.deepEqual(
    illustrated.map(([tile]) => tile).sort((a, b) => a - b),
    Array.from({ length: 72 }, (_, i) => i),
  )
  assert.equal(new Set(illustrated.map(([, frame]) => frame)).size, 72)
  const beforePractice = await status()
  await name('练习')
  assert.ok(await get('.trial-actions .primary').isDisabled())
  await click('.trial-pass')
  assert.match(await get('.trial-bill').textContent(), /2 \/ 2/)
  await name('确认行程')
  await name('体验探测')
  await name('猎犬探测')
  await name('调度员探测')
  assert.match(await get('.trial-signals').textContent(), /车站 · 3/)
  await click('.trial-signals button')
  assert.match(await get('.trial-signals').textContent(), /车站 · 8/)
  await name('王牌探测')
  await name('体验结算')
  await click('.trial-people button', 2)
  assert.match(await get('.trial-result').textContent(), /多数突围/)
  await name('完成练习')
  assert.deepEqual(await status(), beforePractice)
  await click('.guide-tabs button', 2)
  const portraits = await get('.book-role .face').evaluateAll(async (nodes) => {
    const tiles = nodes.map((node) => {
      const css = getComputedStyle(node)
      return [css.backgroundImage.slice(5, -2), css.backgroundPosition]
    })
    const images = new Set(tiles.map(([url]) => url))
    for (const url of images) {
      const bitmap = new Image()
      bitmap.src = url
      await bitmap.decode()
      if (bitmap.naturalWidth < 800 || Math.abs(bitmap.naturalWidth - 2 * bitmap.naturalHeight) > 2)
        throw Error('角色图集尺寸异常')
    }
    return [images.size, new Set(tiles.map((pair) => pair.join('|'))).size]
  })
  assert.deepEqual(portraits, [7, 50])
  await get('.book-search input').fill('纸鸢')
  assert.equal(await get('.book-role').count(), 1)
  await escape()
  console.log('棋盘、模型、线网规划及图鉴通过')
  await ready()
  const dice = (await status()).s.die
  await page.reload()
  await get('.roll-stats').waitFor()
  assert.equal((await status()).s.die, dice)
  await click('.hand .item:nth-child(2)')
  await name('使用道具')
  assert.equal((await status()).s.usedCard, 'cloak')
  await get('.announcement.card [data-tile="30"]').waitFor()
  await click('.roll-stats')
  await get('.turn-breakdown .ticket-fact [data-tile="30"]').waitFor()
  assert.match(await get('.turn-breakdown').textContent(), /到站后进入隐身/)
  await name('继续选路')
  const reachable = get('.station[aria-label$=" 可达"]')
  const target = await reachable.first().getAttribute('data-stop')
  await reachable.first().press('Enter')
  await get('.station-go.chosen').first().waitFor()
  await click('.station-go.chosen')
  // A random first move may land on a story or a market. Finish that
  // decision before looking for the next seat's pause control.
  await get('.story-choice, .ai-turn').first().waitFor()
  if ((await status()).s.pending) await click('.story-choice')
  await pause()
  assert.equal((await status()).s.players[0].station, target)
  console.log('读档、使用道具和选择可达站通过')
  await open()
  assert.equal(await get('.mode-options button').count(), 5)
  assert.equal(await get('.city-options button').count(), 16)
  await tab(1)
  await name('同屏轮流')
  await tab(2)
  const size = (i) => click('.team-presets button', i)
  assert.equal(await get('.team-presets button').count(), 3)
  for (const [i, runners, hunters] of [
    [0, 2, 3],
    [2, 4, 6],
    [1, 3, 5],
  ]) {
    await size(i)
    assert.equal(await get('select[aria-label="逃跑者"]').inputValue(), String(runners))
    assert.equal(await get('select[aria-label="追踪者"]').inputValue(), String(hunters))
    assert.match(await get('.setup-foot').innerText(), new RegExp(runners + hunters + ' 名玩家'))
    assert.equal((await get('.win-threshold').textContent()).includes('平局'), runners % 2 === 0)
  }
  await get('.seed-pick input').fill('35421')
  await start()
  for (let i = 0; i < 8; i++) {
    await get('.handover').waitFor()
    assert.equal(await get('.map,.hand,canvas.figures').count(), 0)
    await name('进入我的回合')
    if (i === 3) assert.equal(await get('.pin-hit').count(), 5)
    await ready()
    if (i === 1) {
      await page.reload()
      await get('.handover').waitFor()
      assert.equal(await get('.map').count(), 0)
      await name('进入我的回合')
    }
    if (i >= 3) {
      assert.equal((await status()).s.probed, false)
      if (i === 3) assert.equal(await get('.pawn-name.runner').count(), 0)
      await click('.probe')
      await get('.probe-control>div').first().waitFor()
      assert.equal((await status()).s.clues.length, (i - 2) * 3)
      assert.equal(await get('button.probe').count(), 0)
    }
    await name('原地待命')
    await click('.picked .go')
  }
  await get('.handover').waitFor()
  assert.equal((await status()).s.round, 2)
  assert.equal(
    (await status()).s.players.reduce((t, p) => t + p.stats.probes, 0),
    5,
  )
  await name('进入我的回合')
  console.log('八席交接、刷新遮屏、追方视野及五次独立探测通过')
  await open()
  await tab(1)
  await name('我来逃')
  await click('.duration summary')
  assert.match(await get('.duration p').innerText(), /真人操作 30 秒/)
  const soloDuration = await get('.duration strong').innerText()
  await name('同屏轮流')
  assert.notEqual(await get('.duration strong').innerText(), soloDuration)
  await name('全 AI')
  assert.match(await get('.duration strong').innerText(), /秒/)
  await name('我来逃')
  await click('.duration summary')
  await click('.to-formation')
  await click('.formation-schedule button', 1)
  assert.equal(await get('.formation-schedule button[aria-pressed=true]').count(), 1)
  await click('.pair-seat', 1)
  await click('.pair-seat', 2)
  await get('.pair-actor').nth(1).getByText('纸鸢').waitFor()
  await click('.to-book')
  await get('.team-book input').fill('换乘小队')
  await click('.team-book form button')
  assert.match(await get('.team-book article').first().innerText(), /换乘小队/)
  await click('.team-book article .secondary')
  await click('.pair-seat', 1)
  await click('.pair-seat', 2)
  await click('.to-book')
  await click('.team-book article .secondary')
  await get('.pair-actor').nth(1).getByText('纸鸢').waitFor()
  await click('.formation-foot .primary')
  assert.match(await get('.seat-info').nth(1).innerText(), /纸鸢/)
  assert.equal(await get('.review-btn').count(), 0)
  await click('.seat-info')
  assert.equal(await get('.cast-grid button').count(), 25)
  await get('.cast-grid button').filter({ hasText: '锦鲤' }).first().click()
  await click('.showcase-expand')
  await get('.showcase.enlarged canvas').waitFor()
  await click('.showcase-controls button')
  await click('.showcase-controls button', 1)
  await click('.showcase-expand')
  assert.equal(await get('.ability-options button').count(), 4)
  await click('.ability-options button', 3)
  await click('.dialog-foot .primary')
  await tab(2)
  await size(2)
  await size(1)
  await get('select[aria-label="逃方骰面"]').selectOption('5')
  assert.equal(await get('.team-presets [aria-pressed=true]').count(), 0)
  await get('.seed-pick input').fill('4294967296')
  assert.equal(await get('.setup-foot .primary').isDisabled(), true)
  await get('.seed-pick input').fill('1429321')
  await start()
  const equip = await status()
  assert.equal(equip.seed, 1429321)
  assert.equal(equip.s.players[0].role, 'lucky')
  assert.equal(equip.s.players[0].ability, 'assist')
  assert.equal(equip.s.settings.runnerDie, 5)
  await page.reload()
  await get('.role-title').waitFor()
  assert.equal((await status()).s.players[0].ability, 'assist')
  await ready()
  await click('.action-options button')
  const waypoint = get('select.waypoint')
  await waypoint.selectOption({ index: 1 })
  const via = await waypoint.inputValue()
  const viaChoice = get('.departure-list > button').first()
  assert.ok((await viaChoice.innerText()).includes(via))
  await viaChoice.click()
  assert.ok((await get('.via-badge').innerText()).includes(via))
  assert.ok((await get('.station-pop').innerText()).includes('途经 ' + via))
  await click('.picked .small-tip')
  console.log('角色装配、3D 预览、技能、自定义参数与途经站通过')
  for (const size of sizes.slice(1)) {
    await page.setViewportSize(size)
    await fits('.new-btn')
    await open()
    await fits('.setup-foot .primary')
    await tab(1)
    await click('.seat-info')
    await click('.cast-grid button', 3)
    await fits('.ability-options button')
    await click('.dialog-foot .link-btn')
    await escape()
  }
  await page.setViewportSize(sizes[1])
  await click('.layer-trigger')
  await click('.directory-trigger')
  await directoryQuery.fill('市域机场线')
  await fits('.directory-controls')
  assert.equal(await get('.directory-stop').count(), 7)
  await click('.directory-title button')
  await get('.layer-trigger.highlight').waitFor()
  await open()
  await tab(0)
  await click('.mode-options button', 4)
  await click('.city-options button', 1)
  await tab(1)
  await name('全 AI')
  await tab(2)
  await get('.seed-pick input').fill('8023')
  await start()
  await pause()
  const watch = await status()
  assert.equal(watch.board, 'guangzhou-orbit')
  assert.deepEqual(watch.humans, [])
  assert.equal(watch.seed, 8023)
  await click('.speed-control')
  await click('.speed-control')
  await click('button.round')
  await get('.roster button').last().click()
  await name('切换观战视角')
  assert.ok((await status()).viewer.startsWith('hunter'))
  await click('.ai-turn [aria-label="继续"]')
  await click('.guide-btn')
  const frozen = await status()
  await page.waitForTimeout(650)
  assert.deepEqual(await status(), frozen)
  await escape()
  await get('.outcome').waitFor({ timeout: 100000 })
  const final = await status()
  assert.ok(final.s.winner)
  assert.ok(final.elapsedMs > 500)
  assert.match(await get('.match-time').innerText(), /本局用时/)
  assert.equal(final.s.phase, 'end')
  assert.equal(await page.evaluate(() => localStorage.getItem('metro:2.0:passport')), null)
  await click('.outcome-sort .segments button', 1)
  await click('.review-btn')
  assert.ok(final.history.steps.length > 5)
  await get('.replay-slider input').fill('2')
  await click('.replay-picks button', 1)
  await click('.change-frame')
  await get('.review-map').waitFor()
  await click('.replay-actions .link-btn')
  await click('.report-foot .secondary')
  await pause()
  assert.deepEqual((await status()).s.initialExits, final.s.initialExits)
  assert.equal((await status()).s.winner, null)
  await open()
  await click('.archive-open')
  await click('.revisit')
  await get('.review-map').waitFor()
  await click('.replay-actions .link-btn')
  assert.equal(await page.evaluate(() => localStorage.getItem('metro:2.0:passport')), null)
  assert.equal((await status()).s.winner, null)
  await click('.record-slot:not(.active) .remove-slot')
  await click('.record-slot:not(.active) .slot-actions button')
  assert.equal(await get('.revisit').count(), 1)
  await click('.record-slot:not(.active) .remove-slot')
  await click('.remove-yes')
  assert.equal(await get('.revisit').count(), 0)
  await context.close()
  console.log('手机布局、AI 观战、弹窗暂停、赛后统计和同种重开通过')
  const archive = await browser.newPage({ offline, viewport: sizes[2], reducedMotion: 'reduce' })
  observe(archive)
  const act = async (selector, index = 0) => archive.locator(selector).nth(index).click()
  const current = () => archive.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)
  const saved = () => archive.evaluate(() => JSON.parse(localStorage.getItem('metro:2.0:recent')))
  const begin = async () => {
    await act('.setup-foot .primary')
    await archive.locator('.setup-foot').waitFor({ state: 'detached' })
  }
  const toss = async () => {
    await act('.big')
    await archive.locator('.roll-stats').waitFor()
    return current()
  }
  await archive.goto(url)
  await act('.new-btn')
  await act('.archive-open')
  await archive.locator('.archive-empty').waitFor()
  await archive.keyboard.press('Escape')
  await archive.locator('.setup-foot').waitFor()
  await archive.keyboard.press('Escape')
  const played = await toss()
  assert.ok(
    await archive.locator('.roll-stats').evaluate((row) => {
      const number = row.querySelector('b')
      const value = number.textContent
      number.textContent = '12'
      const fits = row.scrollWidth <= row.clientWidth + 1 && row.clientHeight < 35
      number.textContent = value
      return fits
    }),
  )
  await act('.roll-stats')
  await archive.locator('.turn-breakdown').waitFor()
  assert.ok(await archive.locator('.turn-breakdown').evaluate((e) => e.scrollWidth <= e.clientWidth + 1))
  await archive.keyboard.press('Escape')
  await act('.new-btn')
  await act('.city-options button', 1)
  await begin()
  assert.notEqual((await current()).board, played.board)
  await archive.reload()
  await act('.new-btn')
  await act('.archive-open')
  await act('.resume-game')
  await archive.locator('.roll-stats').waitFor()
  {
    const resumed = await current()
    assert.ok(resumed.elapsedMs >= played.elapsedMs)
    assert.deepEqual({ ...resumed, elapsedMs: played.elapsedMs }, played)
  }
  assert.deepEqual(await saved(), [])
  await act('.new-btn')
  await act('.preset-tabs button', 1)
  await archive.getByText('同屏轮流', { exact: true }).click()
  await begin()
  await act('.handover .primary')
  const shared = await toss()
  await act('.new-btn')
  await act('.preset-tabs button', 1)
  await archive.getByText('我来逃', { exact: true }).click()
  await begin()
  const solo = await toss()
  await act('.new-btn')
  await act('.archive-open')
  await act('.resume-game')
  await archive.locator('.handover').waitFor()
  assert.equal(await archive.locator('.map,.hand,canvas.figures').count(), 0)
  {
    const resumed = await current()
    assert.ok(resumed.elapsedMs >= shared.elapsedMs)
    assert.deepEqual({ ...resumed, elapsedMs: shared.elapsedMs }, { ...shared, pass: true })
  }
  await act('.handover .primary')
  {
    const resumed = await current()
    assert.ok(resumed.elapsedMs >= shared.elapsedMs)
    assert.deepEqual({ ...resumed, elapsedMs: shared.elapsedMs }, shared)
  }
  assert.equal((await saved())[0].match.seed, solo.seed)
  await archive.evaluate(() =>
    Object.defineProperty(Storage.prototype, 'setItem', {
      value() {
        throw new Error('quota')
      },
    }),
  )
  await act('.new-btn')
  await act('.preset-tabs button', 1)
  await archive.getByText('我来逃', { exact: true }).click()
  await begin()
  await act('.new-btn')
  await act('.archive-open')
  await archive.locator('.archive-alert').waitFor()
  await archive.close()
  console.log('窄屏归档、恢复骰点、多人交接遮挡、只读复盘、删除和容量告警通过')
  const fallback = await browser.newPage({ offline, viewport: sizes[1] })
  observe(fallback)
  await fallback.addInitScript((k) => {
    localStorage.setItem(k, JSON.stringify({ board: 'shanghai-full', s: { players: {} } }))
    localStorage.setItem('metro:2.0:passport', '{}')
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...options) {
      return type.startsWith('webgl') ? null : get.call(this, type, ...options)
    }
  }, key)
  await fallback.goto(url)
  await fallback.locator('.role-title').waitFor()
  await fallback.locator('.pin image').first().waitFor()
  assert.equal(await fallback.locator('.pin image').count(), 8)
  assert.equal(await fallback.locator('canvas.figures').count(), 0)
  await checkCamera(fallback)
  await fallback.locator('.big').click()
  await fallback.locator('.roll-stats').waitFor()
  await fallback.close()
  assert.deepEqual(errors, [])
  console.log('损坏存档和 WebGL 降级通过')
} catch (error) {
  if (errors.length) console.error(errors.slice(0, 4))
  throw error
} finally {
  await browser.close()
}
