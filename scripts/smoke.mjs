// Exercise the shipping UI. Use SMOKE_URL for a development or preview build.
import { fixedScene, snapshot, fixtureRequest } from './scene.mjs'
import { roleIds, roles } from '../src/game/roles.ts'
import { newProfile } from '../src/ui/hub/progress.ts'
import { profileKey } from '../src/ui/hub/profileStore.ts'
import { baseUnit } from '../src/ui/hub/heroes.ts'
// Playwright's ephemeral context is closed without traces, videos or snapshots.
import { launchBrowser, previewUrl as url, pageReady } from './browser.mjs'
import assert from 'node:assert/strict'
import { storageKey, fresh, packSession } from '../src/ui/session.ts'
import { cityBoard } from '../src/maps/catalog.ts'
import { zoneFor, zones } from '../src/maps/markers.ts'
import { roll } from '../src/game/engine.ts'
import { openPatrol, currentPatrol } from '../src/game/patrol.ts'
import { opening } from '../src/game/setup.ts'
const browser = await launchBrowser()
const offline = url.startsWith('file:')
const errors = []
const sizes = [
  { width: 1366, height: 768 },
  { width: 1024, height: 768 },
  { width: 800, height: 450 },
]
const key = storageKey('current')
async function checkHeader(page) {
  const original = page.viewportSize()
  for (const width of [800, 816, 844, 861, 941, 981, 1051, 1191, 1291, 1366, 1440]) {
    await page.setViewportSize({ width, height: Math.min(800, Math.round(width * 0.57)) })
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
        const parts = ['.match-insignia', '.city', '.timeline', 'nav'].map((q) =>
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
async function checkCamera(page, actor) {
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
  await page.getByLabel('定位我的特员').first().click()
  const target = await settle()
  await page.mouse.click(target.x, target.y)
  assert.ok((await page.locator('.station-pop').first().innerText()).includes(actor))
  await page.keyboard.press('Escape')
  await page.locator('.station-pop').waitFor({ state: 'detached' })
  assert.equal(await page.locator('.veil').count(), 0)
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
    if (offline && !fixtureRequest(r) && /^https?:/.test(r.url()))
      errors.push('Unexpected external resource ' + r.url())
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
  await fixedScene(page, packSession(g))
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
  if (listen) {
    s.round = 1
    openPatrol(s)
    s.round = 2
    openPatrol(s)
  }
  g.s = { ...roll(s), points: 1 }
  await fixedScene(page, packSession(g))
  await click(page, '进入我的回合')
  assert.equal((await snapshot(page)).viewer, 'hunter1')
  if (listen) {
    const circles = currentPatrol(s).circles
    const hot = circles.filter((c) => c.count)
    for (const expected of [hot.length, 0, circles.length]) {
      await page.locator('.patrol-toggle').click()
      assert.equal(await page.locator('[data-patrol]').count(), expected)
    }
    await page.locator('.patrol-read').click()
    await page.locator('.patrol-time button').last().click()
    assert.match(await page.locator('.patrol-summary').innerText(), /仅回顾上轮/)
    await page.locator('.patrol-time button').first().click()
    assert.equal(await page.locator('.patrol-list button').count(), circles.length)
    await page.locator('.patrol-room .scope-footer button').click()
    const view = await snapshot(page)
    assert.deepEqual(view.s.intel, g.s.intel)
    assert.equal(view.s.points, 1)
  }
  await page.locator('.probe').click()
  const near = page.locator('.near-report:not(.patrol-log)')
  await near.locator('summary').click()
  assert.match(await near.innerText(), /1 站有信号/)
  assert.match(await near.locator('[data-contact=true]').innerText(), /人民广场/)
  assert.doesNotMatch(await near.innerText(), /假人位于|隐身者位于/)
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
  assert.equal((await snapshot(page)).s.intel.energy, 7)
  await page.getByLabel('查找站点').fill('人民广场')
  await page.getByLabel('查找站点').press('Enter')
  await page.locator('.sweep-kinds button').first().click()
  assert.equal(await page.locator('.scan-room .sweep-preview').count(), 1)
  await page.locator('.scan-commit .primary').press('Enter')
  assert.equal(await page.locator('.scan-commit .secondary:focus').count(), 1)
  await page.keyboard.press('Enter')
  assert.equal(await page.locator('.scan-commit .primary:focus').count(), 1)
  assert.equal((await snapshot(page)).s.intel.reports.length, 0)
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
  const read = await snapshot(page)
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
  // Render that same recorded action in a completed match, without taking
  // another turn. Only the post-match replay may render the breakdown.
  read.s.phase = 'end'
  read.s.winner = 'hunter'
  read.s.round = read.s.settings.rounds
  read.s.intel.echoes = []
  read.history.origins = read.s.players.map((p) => p.station)
  await fixedScene(page, read)
  await page.locator('.review-btn').click()
  assert.match(await page.locator('.replay-breakdown').innerText(), /隐身 1 人/)
  assert.match(await page.locator('.replay-breakdown').innerText(), /假信号 1 个/)
  assert.ok((await page.locator('.replay-scan circle').count()) > 1)
  if (listen) {
    assert.equal(
      await page.locator('.replay-patrol').count(),
      currentPatrol(s).circles.filter((c) => c.count).length,
    )
    assert.match(await page.locator('.replay-tactic').innerText(), /巡检/)
    assert.equal(await page.locator('.replay-scan circle').count(), 7)
    assert.equal(await page.locator('.replay-scan path').count(), 1)
    assert.match(await page.locator('.replay-leg').innerText(), /2 号线监听 .*覆盖 7 站/)
  }
}
async function starterSeats() {
  const page = await browser.newPage({ offline, viewport: sizes[0], reducedMotion: 'reduce' })
  observe(page)
  const q = (s) => page.locator(s)
  await page.goto(url)
  await pageReady(page)
  await q('.launch-game').click()
  await pageReady(page)
  await click(page, '同屏轮流')
  assert.equal(await q('.public-seats button[aria-pressed=true]').count(), 2)
  assert.equal(await q('.public-seats button:enabled').count(), 2)
  await q('.launch-page footer button').click()
  await pageReady(page)
  for (const id of ['swift', 'hound']) {
    await q('.private-curtain .primary').click()
    await q('.blind-seat:enabled').first().click()
    assert.equal(await q('.cast-grid button:enabled').count(), 1)
    assert.equal(await q('.cast-grid button').first().getAttribute('data-cast'), id)
    assert.equal(await q('.cast-grid button:disabled').count(), 24)
    await q('.dialog-foot .primary').click()
    await click(page, '随机阵容')
    assert.ok(await q('.blind-seat').first().isEnabled())
    await q('.blind-lock .primary').click()
    await pageReady(page)
  }
  assert.equal(await status(page), null)
  await page.close()
  console.log('Passed starter roster limits, draft ownership and seated players')
}
async function blindPick(page, compact) {
  const q = (selector) => page.locator(selector)
  const pickMap = async (id) => {
    await q('.map-setting').click()
    assert.equal(await q('.zone-label').count(), zones.length)
    const zone = zoneFor(id)
    await q('[data-zone="' + zone.id + '"]').click()
    assert.equal(await q('.map-label[data-map]').count(), zone.maps.length)
    await q('[data-map="' + id + '"]').click()
    const first = q('.line-legend [data-line]').first()
    await first.click()
    assert.equal(await first.getAttribute('aria-pressed'), 'true')
    assert.equal(await q('.rail-lens [data-track]').count(), cityBoard(id).lines.length)
    await q('.map-confirm').click()
    await pageReady(page)
    assert.equal(await q('.station-setting').getAttribute('data-city'), id)
    await q('.launch-game').click()
    await pageReady(page)
    assert.equal(await q('[role=dialog]').count(), 0)
    await fits(page, '.launch-page footer button')
  }
  await pickMap('shijiazhuang-night')
  assert.match(await q('.network-pane h2').innerText(), /三角突围/)
  assert.doesNotMatch(await q('.network-pane h2').innerText(), /石家庄/)
  assert.match(await q('.launch-figures').innerText(), /12 轮/)
  assert.ok(await page.getByLabel('3 名夜渡盟特员').isDisabled())
  assert.ok(await page.getByLabel('4 名巡轨署特员').isDisabled())
  assert.equal(await q('.public-seats button').count(), 5)
  await q('.launch-return').click()
  await pageReady(page)
  await pickMap('shanghai-full')
  assert.match(await q('.network-pane h2').innerText(), /浦江纵横/)
  assert.equal(await q('.mode-options').count(), 0)
  await click(page, '同屏轮流')
  await page.getByLabel('2 名夜渡盟特员').click()
  await page.getByLabel('7 名巡轨署特员').click()
  assert.match(await q('.count-warning').innerText(), /挑战组合/)
  assert.match(await q('.count-advice').innerText(), /1 人平局/)
  assert.equal(await q('.public-seats [aria-pressed=true]').count(), 9)
  await q('.count-warning button').click()
  assert.equal(await q('.public-seats button').count(), 5)
  await page.getByLabel('4 名夜渡盟特员').click()
  assert.ok(await page.getByLabel('4 名巡轨署特员').isDisabled())
  assert.equal(await page.getByLabel('5 名巡轨署特员').getAttribute('aria-pressed'), 'true')
  await page.getByLabel('7 名巡轨署特员').click()
  assert.match(await q('.count-advice').innerText(), /3 人获胜，2 人平局/)
  assert.equal(await q('.public-seats [aria-pressed=true]').count(), 11)
  await page.getByLabel('3 名夜渡盟特员').click()
  await page.getByLabel('5 名巡轨署特员').click()
  assert.equal(await q('.count-warning').count(), 0)
  assert.equal(await q('.public-seats .face').count(), 0)
  assert.equal(await q('.public-seats [aria-pressed=true]').count(), 8)
  assert.match(await q('.launch-figures').innerText(), /22 轮/)
  await q('.seed-setting summary').click()
  const map = cityBoard('shanghai-full')
  const seed = 17423
  const draw = opening(map, map.settings, seed)
  const first = draw.runners[0]
  let startingCard
  await q('.seed-setting input').fill(String(seed))
  await q('.launch-page footer button').click()
  await pageReady(page)
  for (const side of ['runner', 'hunter', 'runner', 'hunter']) {
    const which = side === 'runner' ? '夜渡盟' : '巡轨署'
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
      const list = page.getByLabel('本局候选站')
      await list.click()
      assert.deepEqual(
        await q('.chart-search > div button').evaluateAll((rows) =>
          rows.map((b) => b.firstChild.textContent),
        ),
        side === 'runner' ? draw.runners : draw.hunters,
      )
      await list.click()
      if (side === 'runner') {
        await page.getByLabel('查找站点').fill(first)
        await page.getByLabel('查找站点').press('Enter')
        await q('.birth-site .secondary').click()
        assert.equal(await q('.assigned').first().innerText(), first)
        await page.getByLabel('查找站点').fill(first)
        await page.getByLabel('查找站点').press('Enter')
        assert.ok(await q('.birth-site .secondary').isDisabled())
      }
      await click(page, side === 'runner' ? '补齐空位' : '一键部署')
      if (side === 'runner') assert.equal(await q('.assigned').first().innerText(), first)
      assert.equal(await q('.assigned').getByText('待选出生站').count(), 0)
      assert.equal(
        await q('.assigned').evaluateAll((nodes) => new Set(nodes.map((n) => n.innerText)).size),
        side === 'runner' ? 3 : 5,
      )
    } else {
      await q('.blind-seat').first().click()
      assert.equal(await q('.cast-grid button').count(), 25)
      assert.equal(await q('.ability-options button').count(), 1)
      assert.equal(await q('.cast-grid button:enabled').count(), side === 'runner' ? 4 : 7)
      assert.equal(await q('.cast-grid button:disabled ~ button:enabled').count(), 0)
      assert.equal(await q('.ability-options button:disabled').count(), 0)
      await graphics(page, '.cast-grid .face')
      if (!compact) {
        if (side === 'runner') await q('.cast-grid [data-cast=guide]').click()
        else await q('.cast-grid button:enabled').last().click()
        assert.ok(await q('.ability-options button').first().isEnabled())
        assert.equal(await q('.ability-options button:enabled').count(), 1)
        await q('.ability-options button').first().click()
      }
      if (side === 'runner') {
        const id = await q('.cast-grid [aria-pressed=true]').getAttribute('data-cast')
        startingCard = roles[id].openingCard
      }
      await q('.dialog-foot .primary').click()
      await click(page, '联动编排')
      assert.equal(await q('.tactics-tools .segments').count(), 0)
      await q('.dialog-head .icon-btn').last().click()
    }
    await q('.blind-lock .primary').click()
    await pageReady(page)
  }
  await click(page, '进入我的回合')
  await q('.pawn-stage[data-renderer]:not([data-pending]) canvas.figures').first().waitFor()
  assert.equal(await status(page), null)
  assert.equal(await q('.order .portrait[title*=玩家]').count(), 8)
  assert.equal(await q('.home-brand,.new-btn').count(), 0)
  assert.equal(await q('.pin-hit').count(), 8)
  assert.equal(await q('.pin image').count(), 0)
  assert.equal(await q('.inventory .empty-item').count(), startingCard ? 2 : 3)
  if (startingCard) await graphics(page, '.inventory [data-card=' + startingCard + '] [data-tile]')
  assert.ok(await q('.meeting-mark').count())
  assert.ok((await q('.mini-overview').textContent()).includes('465'))
  assert.ok(await q('header img').evaluate((i) => i.naturalWidth > 0))
  if (!compact) {
    await checkHeader(page)
    await checkCamera(page, first)
  }
  const frame = () =>
    page.evaluate(() => {
      const bar = document.querySelector('.command-deck').getBoundingClientRect()
      const map = document.querySelector('.board').getBoundingClientRect()
      const camera = document.querySelector('svg.map>g').getScreenCTM()
      return [bar.width, bar.top, map.width, map.bottom, camera.toString()]
    })
  const bounds = await frame()
  assert.deepEqual(bounds.slice(0, 2), bounds.slice(2, 4))
  await q('.seat-profile').click()
  await q('.field-dossier .traits').waitFor()
  await q('.field-dossier .seat-effects').waitFor()
  assert.deepEqual(await frame(), bounds)
  await q('.dialog-head .icon-btn').last().click()
  await q('.order .portrait.current').click()
  await q('.profile-text .seat-effects').waitFor()
  await q('.dialog-head .icon-btn').last().click()
  await q('.order .portrait.hunter').first().click()
  await q('.profile-text .traits').waitFor()
  assert.equal(
    await q('.profile-text .seat-effects').count(),
    0,
    'Private effects belong to the viewing seat',
  )
  await q('.dialog-head .icon-btn').last().click()
  await q('.mission').click()
  assert.match(await q('.origin').innerText(), /联络站/)
  await q('.dialog-head .icon-btn').last().click()
  await q('.big').click()
  await q('.roll-stats').click()
  await q('.turn-breakdown .ticket-value').waitFor()
  assert.deepEqual(await frame(), bounds)
  await q('.dialog-head .icon-btn').last().click()
  assert.equal(await status(page), null)
  await page.reload()
  await pageReady(page)
  await q('.page-hall').waitFor()
  assert.equal(await q('.panel,.handover,.continue-trip').count(), 0)
  assert.equal(await status(page), null)
}
try {
  await starterSeats()
  for (const size of sizes) {
    const page = await browser.newPage({ offline, viewport: size, reducedMotion: 'reduce' })
    observe(page)
    const profile = newProfile(Date.now())
    for (const side of ['runner', 'hunter']) {
      for (const id of roleIds(side).slice(0, side === 'runner' ? 4 : 7))
        profile.heroes.units[id] = baseUnit(id)
    }
    await page.addInitScript(
      ([key, value]) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value))
      },
      [storageKey(profileKey), profile],
    )
    await page.goto(url)
    await pageReady(page)
    await page.locator('.station-setting[data-built]').waitFor()
    await fits(page, '.terminal')
    await fits(page, '.launch-game')
    assert.ok(
      await page.locator('.terminal').evaluate((el) => el.getBoundingClientRect().height === innerHeight),
    )
    assert.equal(await status(page), null)
    assert.doesNotMatch(await page.locator('.terminal').innerText(), /本机存档|玩法指南|城市护照/)
    assert.ok(await page.locator('[data-page=bag]').isVisible())
    await blindPick(page, size.width <= 800)
    await reportFixture(page, size.width !== 800)
    await counterFixture(page)
    await page.close()
    console.log('Passed', size.width, size.height)
    assert.deepEqual(errors, [])
  }
} finally {
  await browser.close()
}
