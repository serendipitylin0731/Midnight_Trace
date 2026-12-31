// End-to-end UI checks using a disposable browser profile. No play loop,
// network services, simulation requests, screenshots or saved traces.
import assert from 'node:assert/strict'
import { fixedScene, snapshot, fixtureRequest } from './scene.mjs'
import { roles } from '../src/game/roles.ts'
import { launchBrowser, previewUrl as url, pageReady, clickControl } from './browser.mjs'
import { cityBoard } from '../src/maps/catalog.ts'
import { zoneFor, zones } from '../src/maps/markers.ts'
import { fresh, packSession, storageKey } from '../src/ui/session.ts'
import { profileKey } from '../src/ui/hub/profileStore.ts'
import { emptyPassport } from '../src/ui/passport.ts'
import { newProfile } from '../src/ui/hub/progress.ts'
import { calendar } from '../src/ui/hub/calendar.ts'
import { stages, tutorialParts } from '../src/ui/hub/campaign.ts'
import { baseUnit } from '../src/ui/hub/heroes.ts'
import { byId, storePrice } from '../src/ui/hub/collection.ts'

const offline = url.startsWith('file:')
const browser = await launchBrowser()
const errors = []
const key = storageKey(profileKey),
  current = storageKey('current')
const sizes = [
  [1440, 900],
  [1280, 720],
  [1024, 768],
  [912, 720],
  [900, 750],
  [960, 540],
  [800, 450],
  [1024, 576],
  [1536, 864],
  [1920, 1080],
  [1920, 820],
]
async function freshPage(width = 1366, height = 768, init, phone = false) {
  const page = await browser.newPage({
    viewport: { width, height },
    screen: { width, height },
    hasTouch: phone,
    isMobile: phone,
    reducedMotion: 'reduce',
    offline,
  })
  page.setDefaultTimeout(7500)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('Too many active WebGL contexts'))
      errors.push(m.text().slice(0, 150))
  })
  if (offline)
    page.on('request', (r) => {
      if (!fixtureRequest(r) && /^https?:/.test(r.url())) errors.push('外部请求 ' + r.url().slice(0, 72))
    })
  if (init) await init(page)
  await page.goto(url)
  await pageReady(phone ? page.frameLocator('#phone-game') : page)
  return page
}
const read = (page, k = key) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), k)
const tab = async (page, index) => {
  const name = ['hall', 'tasks', 'career', 'draw', 'closet', 'story', 'heroes', 'bag'][index]
  const q = (s) => page.locator(s)
  if (await q('.page-closet [data-back][data-page=career]').count())
    await clickControl(page)('.page-closet [data-back]')
  if (!(await q('.page-hall').count())) {
    const backToList = q('[data-back][aria-label=返回列表]')
    if (await backToList.isVisible()) {
      await backToList.click()
      await pageReady(page)
    }
    await q('[data-page=hall]').click()
  }
  if (name === 'closet') {
    await q('.page-hall [data-page=career]').click()
    await q('.collection-key').click()
  } else if (name !== 'hall') await q('.page-hall [data-page="' + name + '"]').click()
  await q('.page-' + name).waitFor()
  await pageReady(page)
}
const closeDialog = (page) => page.locator('.dialog-head .icon-btn').last().click()
async function fits(page, selector, allowOverflow = false) {
  const errors = await page.locator(selector).evaluateAll((els, overflow) => {
    const issue = []
    for (const el of els) {
      const { x, y, width: w, height: h } = el.getBoundingClientRect()
      if (
        !w ||
        !h ||
        x < -1 ||
        y < -1 ||
        x + w > innerWidth + 1 ||
        y + h > innerHeight + 1 ||
        (!overflow && el.scrollWidth > el.clientWidth + 2) ||
        !el.contains(document.elementFromPoint(x + w / 2, y + h / 2))
      )
        issue.push([
          el.className,
          el.textContent.slice(0, 16),
          ...[x, y, w, h, el.scrollWidth - el.clientWidth].map(Math.round),
        ])
    }
    return els.length ? issue : ['no matches']
  }, allowOverflow)
  assert.deepEqual(errors, [], page.viewportSize().width + 'px · ' + selector + ' ' + JSON.stringify(errors))
}
async function checkHallTools(surface) {
  const row = await surface.locator('.hall-tools').evaluate((el) => {
    const buttons = [...el.querySelectorAll('button')].map((button) => button.getBoundingClientRect())
    const settings = buttons.at(-1)
    return {
      count: buttons.length,
      topRight: settings.top < innerHeight * 0.1 && settings.right > innerWidth * 0.9,
      aligned: buttons.every(
        (box, i) =>
          Math.abs(box.top + box.height / 2 - settings.top - settings.height / 2) < 1 &&
          (!i || (buttons[i - 1].right < box.left && box.left - buttons[i - 1].right < settings.width)),
      ),
    }
  })
  assert.deepEqual(row, { count: 3, topRight: true, aligned: true })
  const change = await surface.locator('.actor-label .actor-switch').boundingBox()
  const eye = await surface.locator('.actor-label .hall-view').boundingBox()
  const gap = eye.x - (change.x + change.width)
  assert.ok(gap >= 0 && gap < change.width && Math.abs(eye.y - change.y) < 1, 'Eye beside operator switch')
}
async function dimensions() {
  const page = await freshPage()
  const q = (s) => page.locator(s)
  const viewport = async ([width, height]) => {
    await page.setViewportSize({ width, height })
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
    )
  }
  await q('.page-hall').waitFor()
  // Stale v4.0 checkpoints never expose a resume control.
  const map = cityBoard('shanghai')
  const fixture = fresh(map, map.settings, ['runner1'], 814)
  await page.evaluate(
    ([key, data]) => localStorage.setItem(key, JSON.stringify(data)),
    [current, packSession(fixture)],
  )
  await page.reload()
  await q('.page-hall').waitFor()
  await pageReady(page)
  assert.equal(await q('.continue-trip,.station-kit,.hall-promo').count(), 0)
  await tab(page, 6)
  const portraits = []
  for (const side of ['runner', 'hunter']) {
    await q('[data-faction=' + side + ']').click()
    const images = await q('.file-card .face').evaluateAll(async (nodes) => {
      const urls = new Set(
        nodes.map((n) => getComputedStyle(n).backgroundImage.match(/url\(["']?([^"')]+)/)?.[1]),
      )
      await Promise.all(
        [...urls].map(async (url) => {
          if (!url) throw Error('Missing portrait URL')
          const image = new Image()
          image.src = url
          await image.decode()
          if (image.naturalWidth < 300 || image.naturalHeight < image.naturalWidth)
            throw Error('Invalid portrait image')
        }),
      )
      return [...urls]
    })
    assert.equal(images.length, 25)
    portraits.push(...images)
  }
  assert.equal(new Set(portraits).size, 50)
  await tab(page, 0)
  for (const size of sizes) {
    await viewport(size)
    await checkHallTools(page)
    await fits(
      page,
      '.hall-settings,.pocket-tools button,.station-gates button,.hall-profile button,.actor-label button,.embark-city button,.launch-game,.standby-touch',
      true,
    )
    const issues = await page.evaluate(() => {
      const s = [
        '.hall-profile',
        '.station-gates',
        '.embark',
        '.actor-tag',
        '.pocket-tools',
        '.hall-settings',
      ]
      const boxes = s.map((sel) => document.querySelector(sel).getBoundingClientRect())
      const hits = []
      const rect = (selector) => document.querySelector(selector).getBoundingClientRect()
      const story = rect('.hall-story')
      const tools = rect('.field-tools')
      const entrances = Array.from(document.querySelectorAll('.station-gates button'))
      const pages = entrances.map((button) => button.dataset.page)
      if (pages.join() !== 'draw,shop,story,heroes,bag,tasks') hits.push(['order', ...pages])
      const [draw, store, , heroes, bag, tasks] = entrances.map((button) => button.getBoundingClientRect())
      if (
        draw.right > store.left ||
        heroes.right > bag.left ||
        bag.right > tasks.left ||
        Math.abs(story.right - tools.right) > 1 ||
        Math.abs(story.right - store.right) > 1
      )
        hits.push(['alignment', 'gates'])
      const portrait = rect('.hub-cutout')
      const target = rect('.standby-touch')
      const center = portrait.left + portrait.width / 2
      if (story.bottom > tools.top || story.right < tools.left || story.left > tools.right)
        hits.push(['story', 'utilities'])
      if (center > innerWidth * 0.365 || center < target.left || center > target.right)
        hits.push(['portrait', 'standby-touch'])
      for (const [i, a] of boxes.entries())
        for (let j = 0; j < i; j++) {
          const b = boxes[j]
          if (
            Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2
          )
            hits.push([s[i], s[j]])
        }
      return hits
    })
    assert.deepEqual(issues, [], size.join('x') + ' hall ' + issues)
  }
  await tab(page, 1)
  for (const size of sizes) {
    await viewport(size)
    await fits(page, '.task-sections button,.take-all,.quest:first-child button')
  }
  await tab(page, 2)
  for (const size of sizes) {
    await viewport(size)
    await fits(page, '.profile-links button,.edit-name,.book-link,.collection-key')
  }
  await tab(page, 4)
  assert.equal(await q('.switch-track button').count(), 4)
  await q('.switch-track button').nth(1).click()
  const entire = await q('.shelf [data-id]').count()
  await q('.closet-filter button').click()
  const owned = await q('.shelf [data-id]').count()
  assert.ok(owned > 0 && owned < entire)
  for (const size of sizes) {
    await viewport(size)
    await fits(page, '.switch-track button,.closet-filter button,.wear-actions button')
  }
  await tab(page, 3)
  assert.equal(await q('.banner-rail [data-banner]').count(), 4)
  for (const size of sizes) {
    await viewport(size)
    // Cropped portraits are positioned outside the rail tabs and clipped.
    await fits(page, '.banner-rail button', true)
    await fits(page, '.banner-rail button b,.banner-info,.pass-wallet,[data-recruit],.banner-bio:visible')
  }
  await tab(page, 7)
  assert.equal(await q('.inventory-grid [data-stock]').count(), 2)
  assert.equal(await q('[data-stock=tickets] small').innerText(), '×3')
  assert.equal(await q('[data-stock=coins]').count(), 0)
  assert.equal(await q('[data-stock^=item-],[data-stock^=ticket-]').count(), 0)
  await q('[data-stock=manuals]').click()
  for (const size of sizes) {
    await viewport(size)
    await fits(page, '.open-recipes,.switch-track button,.inventory-detail button')
  }
  await tab(page, 0)
  await q('.launch-game').click()
  await q('.network-pane .drop-toggle').click()
  assert.equal(await q('.map-drops [data-drop]').count(), 10)
  await page.keyboard.press('Escape')
  assert.equal(await q('.map-drops').count(), 0)
  for (const size of sizes) {
    await viewport(size)
    await fits(page, '.launch-return,.launch-page footer button,.segments button')
  }
  await page.close()
  console.log(
    'Verified 50 unique portraits and live lobby, pages and full-screen setup at',
    sizes.length,
    'sizes',
  )
}
async function lifecycle(width, height, motion = false) {
  const page = await freshPage(width, height)
  const q = (s) => page.locator(s)
  const click = clickControl(page)
  const profile = () => read(page)
  await q('.launch-game').waitFor()
  assert.equal(await q('.hub-tabs').count(), 0)
  assert.deepEqual(
    (await q('.page-hall [data-page]').evaluateAll((nodes) => nodes.map((n) => n.dataset.page))).sort(),
    ['bag', 'calendar', 'career', 'draw', 'heroes', 'shop', 'story', 'tasks'],
  )
  assert.equal(await read(page, current), null)
  const start = await profile()
  assert.equal(start.heroes.tickets, 3)
  assert.equal(start.heroes.coins, 0)
  assert.match(await q('.station-gates [data-page=draw]').textContent(), /新手十连半价/)
  assert.equal(Object.keys(start.heroes.units).length, 2)
  assert.equal(start.record.played, 0)
  await click('[aria-label="隐藏大厅界面"]')
  await q('.reveal-hud').waitFor()
  await page.keyboard.press('Escape')
  const beforeMap = await read(page, 'midnight:loading-scenes')
  const savedMap = await read(page, storageKey('lobby-map'))
  await click('.map-setting')
  assert.equal(await q('.zone-label').count(), zones.length)
  await click('[data-zone="' + zoneFor('guangzhou-night').id + '"]')
  await click('[data-map=guangzhou-night]')
  assert.ok(await q('.map-drawer .line-legend').count())
  await q('.station-feed[data-built=guangzhou-night]').waitFor()
  assert.equal(await q('.station-setting').getAttribute('data-built'), 'guangzhou-night')
  assert.equal(await read(page, storageKey('lobby-map')), savedMap)
  await click('.map-confirm')
  assert.equal(await read(page, storageKey('lobby-map')), 'guangzhou-night')
  assert.deepEqual(await read(page, 'midnight:loading-scenes'), beforeMap)
  assert.match(await q('.station-preview').innerText(), /羊城夜行/)
  await q('.station-setting[data-built=guangzhou-night]').waitFor()
  assert.equal(await q('.page-hall .book-link').count(), 0)
  await click('.launch-game')
  assert.match(await q('.network-pane h2').innerText(), /羊城夜行/)
  assert.equal(await q('[role=dialog]').count(), 0)
  await click('.launch-return')
  await click('.checkin')
  const days = await q('[data-date]').count()
  const today = calendar(start.day.key)
  assert.equal(days, today.length)
  await q('[data-date]')
    .nth(today.date === 1 ? 1 : 0)
    .click()
  assert.match(await q('[data-attend]').innerText(), /返回今天/)
  await click('[data-attend]')
  assert.equal((await profile()).heroes.coins, 0)
  await click('[data-attend]')
  assert.equal((await profile()).heroes.coins, 100)
  await q('.reward-actions').waitFor()
  assert.ok((await q('[data-reward]').count()) >= 3)
  assert.equal(await q('[data-reward=tickets]').count(), 0)
  assert.equal(await q('[data-reward=coins] b').innerText(), '+100')
  assert.equal(await q('[data-reward=manuals] b').innerText(), '+2')
  assert.equal(await q('[data-reward=xp] b').innerText(), '+20')
  await fits(page, '.reward-actions button')
  await page.keyboard.press('Escape')
  await q('.reward-body').waitFor({ state: 'detached' })
  assert.ok(await q('[data-attend]').isDisabled())
  assert.equal(await q('.day-stamp').count(), 1)
  await closeDialog(page)
  await tab(page, 1)
  await q('.quest-page').waitFor()
  assert.ok(await q('.take-all').isDisabled())
  assert.equal(await q('.quest').count(), 4)
  await q('.task-sections button').nth(1).click()
  assert.equal(await q('.quest').count(), 6)
  await q('.task-sections button').nth(2).click()
  assert.equal(await q('.quest').count(), 18)
  await page.getByRole('button', { name: '包围成功 前往' }).click()
  assert.match(await q('.public-seats [aria-pressed=true]').innerText(), /巡轨署 1/)
  await click('.launch-return')
  await q('.task-sections button').last().click()
  assert.equal(await q('.job-list button').count(), 21)
  await q('.job-intro button').last().click()
  assert.equal(await q('.job-list.hunter button').count(), 21)
  await click('.job-list button')
  assert.match(await q('.network-pane h2').innerText(), /浦江纵横/)
  await click('.launch-return')
  await tab(page, 2)
  await click('.edit-name')
  await q('.rename-form input').fill('   ')
  assert.ok(await q('.rename-form button').isDisabled())
  await q('.rename-form input').fill('天桥夜航')
  await q('.rename-form input').press('Enter')
  assert.equal((await profile()).name, '天桥夜航')
  const outside = q('.career-data .switch-track button')
  await outside.nth(2).click()
  assert.equal(await q('.career-period button').count(), 3)
  await q('.career-period button').last().click()
  assert.equal(await q('.career-analysis .empty-log').count(), 1)
  await tab(page, 3)
  await click('[data-banner=lantern]')
  await click('.banner-info[aria-label="概率与保底"]')
  assert.match(await q('.pull-notes').innerText(), /50/)
  await closeDialog(page)
  if (motion) await page.emulateMedia({ reducedMotion: 'no-preference' })
  await click('.draw-one')
  if (motion) await click('.skip-drop')
  await q('.arrival-card').waitFor()
  assert.equal((await profile()).heroes.total, 1)
  assert.equal((await profile()).heroes.tickets, 0)
  await click('.arrival-footer .metal-btn')
  assert.ok(await q('.draw-one').isDisabled())
  await click('.banner-info[aria-label=招募记录]')
  assert.equal(await q('.dispatch-log').count(), 1)
  await closeDialog(page)
  await tab(page, 2)
  await click('.book-link')
  await q('.travel-book').waitFor()
  await closeDialog(page)
  const stable = await profile()
  await page.reload()
  await q('.launch-game').waitFor()
  assert.deepEqual(await profile(), stable)
  await page.close()
  console.log(
    'Verified check-in, map drawer, full page setup, tasks, commissions, rename, recruitment and passport at',
    width,
  )
}
async function compactStorySign() {
  const profile = newProfile(Date.now())
  const longest = stages.reduce((a, b) => (a.title.length > b.title.length ? a : b))
  const cleared = stages.slice(0, stages.indexOf(longest))
  profile.story = { lesson: tutorialParts, flags: Object.fromEntries(cleared.map((stage) => [stage.id, 7])) }
  for (const [w, h] of [
    [568, 320],
    [844, 390],
  ]) {
    const page = await freshPage(
      w,
      h,
      (p) => p.addInitScript(([id, data]) => localStorage.setItem(id, JSON.stringify(data)), [key, profile]),
      true,
    )
    const story = page.frameLocator('#phone-game').locator('.hall-story')
    assert.ok((await story.innerText()).includes(longest.title))
    await checkHallTools(page.frameLocator('#phone-game'))
    const gap = await story.evaluate((el) => {
      const box = (selector) => el.querySelector(selector).getBoundingClientRect()
      return box('.chapter-track').left - box('.next-stop').right
    })
    assert.ok(gap >= 2, w + 'px · stage title overlaps progress lights')
    await page.close()
  }
}
async function skaterInHall() {
  const profile = newProfile(Date.now())
  profile.heroes.units.skater = baseUnit('skater')
  profile.items.showcase = 'skater'
  const m = cityBoard('shanghai')
  const game = packSession(fresh(m, m.settings, ['runner1'], 2702))
  const page = await freshPage(1440, 900, (p) =>
    p.addInitScript(
      ({ key, profile, current, game }) => {
        localStorage.setItem(key, JSON.stringify(profile))
        localStorage.setItem(current, JSON.stringify(game))
      },
      { key, profile, current, game },
    ),
  )
  await page.locator('.page-hall').waitFor()
  const cutout = page.locator('.hub-cutout[data-look=skater]')
  await cutout.locator('img').evaluate((img) => img.decode())
  // Also exercise the breakpoints where the name moves under the side menu.
  const layouts = sizes
  for (const clean of [false, true]) {
    if (clean) await page.getByLabel('隐藏大厅界面').click()
    for (const [width, height] of layouts) {
      await page.setViewportSize({ width, height })
      await fits(page, clean ? '.reveal-hud' : '.actor-label button,.field-tools button', true)
      const issues = await cutout.evaluate((art) => {
        const box = art.getBoundingClientRect()
        const bad = []
        if (box.top < 0 || box.bottom > innerHeight || box.left < 0 || box.right > innerWidth)
          bad.push('crop')
        if (getComputedStyle(art).maskImage !== 'none') bad.push('gradient')
        // Lower legs, both shoes, deck and trucks fill the lowest third of this image.
        const controls = '.actor-tag,.timetable,.reveal-hud,.city-alone'
        for (const el of document.querySelectorAll(controls)) {
          const b = el.getBoundingClientRect()
          if (
            b.top < box.bottom &&
            b.bottom > box.bottom - box.height / 3 &&
            b.left < box.right &&
            b.right > box.left
          )
            bad.push(el.className)
        }
        return bad
      })
      assert.deepEqual(issues, [], `Skater at ${width}×${height} (clean=${clean}): ${issues}`)
    }
  }
  await page.close()
  console.log('Verified both feet and skateboard clear of the lobby controls at', layouts.length, 'sizes')
}
async function wardrobe() {
  const p = newProfile(Date.now())
  p.items.owned.push('sunrise', 'skin-lucky', 'skin-ace')
  p.heroes.units.lucky = baseUnit('lucky')
  p.heroes.units.ace = baseUnit('ace')
  const page = await freshPage(1280, 720, async (page) => {
    await page.addInitScript(
      ([key, p]) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(p))
      },
      [key, p],
    )
  })
  const q = (s) => page.locator(s)
  const click = clickControl(page)
  const outfits = async (who, skins) => {
    await tab(page, 6)
    await click('[data-faction=' + roles[who].side + ']')
    await click('.file-card[data-hero=' + who + ']')
    await click('.look-access')
    const ids = await q('[data-outfit]').evaluateAll((ns) => ns.map((n) => n.dataset.outfit))
    assert.deepEqual(ids, ['original', ...skins])
    await q('.outfit-art .showcase canvas').waitFor()
  }
  await outfits('swift', ['courier', 'sunrise'])
  await click('[data-outfit=sunrise]')
  const canvas = q('.showcase canvas[data-look=sunrise]')
  const before = await canvas.screenshot()
  const box = await canvas.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 8 })
  await page.mouse.up()
  assert.ok(!before.equals(await canvas.screenshot()), 'drag should turn the model')
  await click('.outfit-tools .signal-btn')
  assert.equal((await read(page)).items.skins.swift, 'sunrise')
  await outfits('ace', ['skin-ace'])
  await click('[data-outfit=skin-ace]')
  await click('.outfit-tools .signal-btn')
  await click('.avatar-access')
  await click('.standby-access')
  await click('[data-outfit=original]')
  await click('.outfit-tools .signal-btn')
  const changed = (await read(page)).items
  assert.equal(changed.equipped.avatar, 'portrait-ace')
  assert.equal(changed.avatarLook, 'skin-ace')
  assert.equal(changed.lobbyLook, 'skin-ace')
  assert.ok(!changed.skins.ace)
  await tab(page, 0)
  await q('.hub-cutout[data-look=skin-ace]').waitFor()
  await q('.hall-id [data-look=skin-ace]').waitFor()
  await outfits('lucky', ['skin-lucky'])
  await click('[data-outfit=skin-lucky]')
  await click('.standby-access')
  await page.reload()
  await q('.hub-cutout[data-look=skin-lucky]').waitFor()
  await q('.hall-id [data-look=skin-ace]').waitFor()
  assert.equal(await read(page, current), null)
  await click('.launch-game')
  await click('.launch-page footer button')
  await click('.blind-lock .primary')
  await click('.blind-tools button:last-child')
  await click('.blind-lock .primary')
  await q('.primary.big').waitFor()
  await q('.pawn-stage[data-renderer]:not([data-pending]) canvas.figures[data-look=sunrise]')
    .first()
    .waitFor()
  await q('.face[data-look=sunrise]').first().waitFor()
  assert.equal(await q('canvas.figures[data-look=skin-lucky]').count(), 0)
  assert.equal((await read(page)).items.showcase, 'lucky')
  await page.close()
  console.log(
    'Verified independent wardrobe, lobby choices, 3D try-on, reload and original outfit restoration',
  )
}
async function desktopViewport() {
  const page = await freshPage()
  const q = (s) => page.locator(s)
  assert.equal(await q('.fullscreen-action').count(), 0)
  await q('.hall-settings').click()
  await q('.mixer .fullscreen-action').click()
  await q('.fullscreen-action[aria-label=退出全屏]').waitFor()
  assert.equal(await page.evaluate(() => document.fullscreenElement === document.documentElement), true)
  await q('.fullscreen-action').click()
  await q('.fullscreen-action[aria-label=进入全屏]').waitFor()
  await q('.dialog-head [aria-label=关闭]').click()
  await q('.map-setting').click()
  await q('[data-zone="' + zoneFor('guangzhou-night').id + '"]').click()
  await q('[data-map=guangzhou-night]').click()
  for (const [width, height] of [
    [390, 844],
    [799, 450],
    [1080, 449],
    [900, 751],
  ]) {
    await page.setViewportSize({ width, height })
    await q('.viewport-cover').waitFor()
    assert.ok(await q('#root').evaluate((e) => e.inert))
    await page.keyboard.press('Escape')
  }
  await page.setViewportSize({ width: 800, height: 450 })
  await q('.viewport-cover').waitFor({ state: 'detached' })
  assert.ok(!(await q('#root').evaluate((e) => e.inert)))
  assert.match(await q('.city-network h2').innerText(), /羊城夜行/)
  await q('.atlas-back').click()
  await q('.atlas-bar [aria-label=关闭选图]').click()
  await page.close()
  console.log(
    'Verified fullscreen, minimum desktop dimensions and non-destructive resizing in the map drawer',
  )
}
async function finish() {
  const board = cityBoard('上海')
  const fixture = fresh(board, board.settings, ['hunter' + board.settings.hunters], 218)
  fixture.s.turn = fixture.s.players.length - 1
  // Place the camera target far enough from the edges that clamping is unnecessary.
  fixture.s.players[fixture.s.turn].station = '人民广场'
  fixture.history.origins[fixture.s.turn] = '人民广场'
  fixture.s.round = fixture.s.settings.rounds
  fixture.elapsedMs = 90000
  const p = { ...newProfile(Date.now()), version: 3 }
  p.heroes.coins = 20
  const migratedBalance = 2000
  const cost = storePrice(byId.lagoon)
  const page = await freshPage(1280, 720, (page) =>
    page.addInitScript(
      ([key, p]) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(p))
      },
      [storageKey('station-v3'), p],
    ),
  )
  const q = (s) => page.locator(s)
  const click = clickControl(page)
  await q('.page-hall').waitFor()
  await q(`.pocket-balance[aria-label="行程币 ${migratedBalance}"]`).waitFor()
  assert.equal((await read(page)).version, 5)
  await tab(page, 4)
  await q('.switch-track button').nth(1).click()
  await click('[data-id="lagoon"]')
  await click('.purchase')
  await click('.confirm-swap .metal-btn')
  assert.equal((await read(page)).heroes.coins, migratedBalance)
  await click('.purchase')
  await click('.confirm-swap .signal-btn')
  assert.ok((await q('.reward-source').innerText()).includes('消耗 ' + cost + ' 枚行程币'))
  assert.match(await q('[data-reward=item]').innerText(), /骰子/)
  assert.ok((await q('.reward-mark .display-die').boundingBox())?.width > 18)
  await click('.reward-actions button')
  assert.equal((await read(page)).heroes.coins, migratedBalance - cost)
  await click('.wear-actions .signal-btn')
  assert.equal((await read(page)).items.equipped.die, 'lagoon')
  await tab(page, 0)
  await fixedScene(page, packSession(fixture), [key, await read(page)])
  async function seePlayer() {
    await q('.primary.big').waitFor()
    await q('.pawn-stage[data-renderer]:not([data-pending])').waitFor()
    await page.waitForFunction(() =>
      [...document.querySelectorAll('canvas.figures')].some((canvas) => {
        const c = canvas.getBoundingClientRect(),
          b = canvas.closest('.board').getBoundingClientRect()
        return (
          Math.abs(c.x + c.width / 2 - b.x - b.width / 2) < 8 &&
          Math.abs(c.y + c.height * 0.8 - b.y - b.height / 2) < 8
        )
      }),
    )
  }
  await seePlayer()
  await page.setViewportSize({ width: 790, height: 560 })
  await q('.viewport-cover').waitFor()
  assert.ok(await q('#root').evaluate((e) => e.inert))
  await page.keyboard.press('Space')
  await page.setViewportSize({ width: 1280, height: 720 })
  await q('.viewport-cover').waitFor({ state: 'detached' })
  assert.equal((await snapshot(page)).runId, fixture.runId)
  assert.equal((await snapshot(page)).s.phase, fixture.s.phase)
  await seePlayer()
  assert.equal(await q('.home-brand,.new-btn,.continue-trip,.turn-deck .fullscreen-action').count(), 0)
  assert.ok(await q('.turn-deck .resign-btn .surrender-flag').isVisible())
  assert.equal(await read(page, current), null)
  assert.equal((await read(page)).stats.games, 0)
  // A single fixed end-of-round wait triggers the real result transition.
  await click('.primary.big')
  await q('.rolled-face[data-skin=lagoon]').waitFor()
  assert.equal(Number(await q('.rolled-face').innerText()), (await snapshot(page)).s.die)
  await click('.action-options button:last-child')
  await click('.primary.go')
  assert.match(await q('.reward-body').innerText(), /第一班车/)
  assert.equal(await q('[data-reward=chips] b').innerText(), '+2')
  assert.equal(await q('[data-reward=xp] b').innerText(), '+140')
  const coins = Number(await q('[data-reward=coins] b').innerText())
  assert.ok(coins >= 520 && coins <= 680)
  await click('.reward-actions button')
  await q('.match-gains').waitFor()
  const recorded = await read(page)
  assert.equal(recorded.record.played, 1)
  assert.equal(recorded.matches[0].id, fixture.runId)
  assert.equal(recorded.matches[0].result, 'win')
  assert.equal(recorded.heroes.coins, migratedBalance - cost + coins)
  assert.equal(recorded.matches[0].coins, coins)
  assert.equal(recorded.xp, 140)
  assert.ok(recorded.matches[0].badges.includes('第一班车'))
  assert.equal(await read(page, current), null)
  assert.deepEqual(await read(page), recorded)
  await click('.match-gains')
  await q('.quest-page .take-all:enabled').waitFor()
  await tab(page, 2)
  await q('.log-strip').click()
  assert.match(await q('.recap-info').innerText(), /全面封锁/)
  await click('.recap .signal-btn')
  await q('.replay-stage').waitFor()
  await closeDialog(page)
  await closeDialog(page)
  await click('.profile-links button:last-child')
  assert.equal(await q('.title-list button').count(), 23)
  await q('.title-choice').filter({ hasText: '第一班车' }).click()
  await tab(page, 0)
  assert.match(await q('.hub-identify').innerText(), /第一班车/)
  assert.equal(await q('.continue-trip').count(), 0)
  assert.equal((await read(page)).heroes.coins, migratedBalance - cost + coins)
  await page.close()
  console.log('Passed real settlement, camera, replay, earned title, die appearance, exchange and reload')
}

async function migrationAndPrivacy() {
  const m = cityBoard('shanghai')
  const older = packSession(fresh(m, m.settings, ['runner1', 'hunter1'], 739))
  delete older.runId
  const passport = {
    ...emptyPassport(),
    played: 4,
    miles: 77,
    boards: ['shanghai-night'],
    tickets: ['shanghai-runner'],
  }
  const page = await freshPage(1024, 768, async (p) =>
    p.addInitScript(
      ({ current, older, legacy, passport }) => {
        if (localStorage.getItem(current)) return
        localStorage.setItem(current, JSON.stringify(older))
        localStorage.setItem(legacy, JSON.stringify(passport))
      },
      { current, older, legacy: storageKey('passport'), passport },
    ),
  )
  const q = (s) => page.locator(s)
  await q('.page-hall').waitFor()
  const data = await read(page)
  assert.equal(data.xp, 450)
  assert.equal(data.record.miles, 77)
  assert.equal(data.stats.games, 0)
  assert.equal(data.record.boards[0], m.id)
  assert.equal(await q('.continue-trip,.board,.handover').count(), 0)
  await page.reload()
  await q('.page-hall').waitFor()
  await pageReady(page)
  assert.equal(await q('.continue-trip,.board,.handover').count(), 0)
  assert.equal((await read(page)).record.played, 4)
  assert.deepEqual(await read(page, storageKey('passport')), passport)
  await page.close()
  const memory = await freshPage(1024, 768, async (p) =>
    p.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get() {
          throw Error('storage unavailable')
        },
      })
    }),
  )
  await memory.locator('.hub-save-alert').waitFor()
  await memory.locator('.checkin').click()
  await memory.locator('[data-attend]').click()
  assert.match(await memory.locator('.reward-actions').innerText(), /仅本次打开/)
  await memory.locator('.reward-actions button').click()
  await closeDialog(memory)
  await tab(memory, 3)
  await memory.locator('[data-banner=lantern]').click()
  await memory.locator('.draw-one').click()
  await memory.locator('.arrival-card').waitFor()
  await memory.locator('.arrival-footer .metal-btn').first().click()
  assert.ok(await memory.locator('.draw-one').isDisabled())
  assert.ok(await memory.locator('.draw-ten').isDisabled())
  await memory.close()
  console.log('Passed old profile, hidden hotseat handover and unavailable storage checks')
}
async function testClock(page, initial) {
  let now = Date.parse(initial + '+08:00')
  // The browser clock is deliberately years ahead of the game server.
  await page.clock.install({ time: offline ? now : Date.parse('2036-03-01T01:12:00Z') })
  if (!offline) await page.route('**/api/time', (route) => route.fulfill({ json: { now } }))
  return async (stamp) => {
    now = Date.parse(stamp + '+08:00')
    if (offline) await page.clock.setSystemTime(now)
  }
}
async function liveTicketTime() {
  for (const phone of [false, true]) {
    let setClock
    const page = await freshPage(
      phone ? 844 : 1366,
      phone ? 390 : 768,
      async (p) => {
        setClock = await testClock(p, '2026-12-30T23:58:39')
        // A legacy fixed daylight preference must never override the hall.
        await p.addInitScript(
          (key) => localStorage.setItem(key, JSON.stringify('day')),
          storageKey('station-daylight'),
        )
      },
      phone,
    )
    const q = (s) => (phone ? page.frameLocator('#phone-game') : page).locator(s)
    const click = clickControl(phone ? page.frameLocator('#phone-game') : page, phone)
    const check = async (time, count) => {
      await q('.midnight-ticket[aria-label="零时车票 · ' + time + '"]')
        .first()
        .waitFor()
      assert.deepEqual(await q('.midnight-ticket text').allTextContents(), Array(count).fill(time))
    }
    await check('23:58', 1)
    await q('.station-setting[data-period=night]').waitFor()
    await click('.hall-settings')
    assert.equal(await q('.mixer [data-time]').count(), 0)
    assert.match(await q('.daylight-setting').innerText(), /23:58 · 夜晚/)
    assert.match(await q('.daylight-setting').innerText(), offline ? /设备换算/ : /服务器校时/)
    await click('.dialog-head [aria-label=关闭]')
    await page.reload()
    await q('.station-setting[data-period=night]').waitFor()
    assert.equal(await q('.pocket-balance[aria-label="行程币 0"] .journey-coin').count(), 1)
    const before = (await read(page)).heroes
    await click('[data-page=bag]')
    await click('.inventory-main .switch-track button:last-child')
    await check('23:58', 2)
    await page.clock.fastForward(22_000)
    await check('23:59', 2)
    await page.clock.fastForward(60_000)
    await check('00:00', 2)
    if (!offline) {
      await page.clock.setSystemTime(Date.parse('2021-03-14T08:59:00Z'))
      await page.clock.fastForward(1000)
      await check('00:00', 2)
    }
    await setClock('2026-12-31T08:05:12')
    await q('body').evaluate(() => window.dispatchEvent(new Event('focus')))
    await check('08:05', 2)
    await click('.ticket-actions .signal-btn')
    await check('08:05', 2)
    await click('.banner-page [data-page=hall]')
    await q('.station-setting[data-period=day]').waitFor()
    await setClock('2026-12-31T16:59:42')
    await q('body').evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await check('16:59', 1)
    await page.clock.fastForward(19_000)
    await check('17:00', 1)
    await q('.station-setting[data-period=dusk]').waitFor()
    assert.deepEqual((await read(page)).heroes, before)
    await page.close()
  }
  console.log('Verified live ticket faces at minute and midnight boundaries, on focus and during navigation')
}
async function calendarClaims() {
  for (const phone of [false, true]) {
    let setClock
    const page = await freshPage(
      phone ? 844 : 1366,
      phone ? 390 : 768,
      async (p) => {
        setClock = await testClock(p, '2026-12-30T23:59:35')
      },
      phone,
    )
    const q = (s) => (phone ? page.frameLocator('#phone-game') : page).locator(s)
    const click = clickControl(phone ? page.frameLocator('#phone-game') : page, phone)
    const today = '.days [aria-current="date"]'
    const close = '.reward-actions button'
    const calendar = q('[role=dialog][aria-label="每月签到"]')
    const history = () => read(page, 'midnight:loading-scenes')
    const before = await history()
    await click('[data-page=calendar]')
    await calendar.waitFor()
    assert.ok(await q('.page-hall .checkin').isVisible())
    assert.deepEqual(await history(), before)
    await click('[data-date="31"]')
    assert.equal((await read(page)).heroes.coins, 0)
    await click(today)
    await q(close).waitFor()
    assert.equal(await q('.dialog-head h2').innerText(), '签到成功')
    assert.equal(await q('[data-reward=material] b').innerText(), '+1')
    await click(close)
    await click(today)
    assert.equal(await q(close).count(), 0)
    assert.ok(await q('[data-attend]').isDisabled())
    assert.equal((await read(page)).heroes.coins, 100)
    await click('[data-date="29"]')
    await page.clock.fastForward(26_000)
    await q(today + '[data-date="31"][aria-pressed=true]').waitFor()
    assert.match(await q('[data-attend]').innerText(), /领取今日补给/)
    await click('[data-attend]')
    await click(close)
    const signed = await read(page)
    assert.equal(signed.heroes.coins, 200)
    assert.equal(signed.signIns.length, 2)
    if (phone) await click('.dialog-head [aria-label=关闭]')
    else await page.keyboard.press('Escape')
    await calendar.waitFor({ state: 'detached' })
    assert.ok(await q('.checkin').evaluate((el) => el === document.activeElement))
    await click('[data-page=tasks]')
    await click('[data-back]')
    await click('[data-page=bag]')
    await click('[data-back]')
    assert.deepEqual(await history(), before)
    await setClock('2026-12-31T00:00:10')
    await page.reload()
    await click('[data-page=calendar]')
    assert.equal(await q('.day-stamp').count(), 2)
    assert.ok(await q('[data-attend]').isDisabled())
    assert.deepEqual((await read(page)).heroes, signed.heroes)
    await page.close()
  }
  console.log(
    'Verified date-cell claims, midnight refresh, duplicate prevention and reload on desktop and touch',
  )
}

async function rolloverReceipt() {
  const previous = newProfile(Date.now() - 8 * 86400000)
  previous.day.claimed.push('day-check')
  previous.day.stats.games = 1
  previous.week.stats.games = 2
  previous.week.stats.wins = 2
  const page = await freshPage(
    844,
    390,
    (p) =>
      p.addInitScript(
        ([id, seed]) => {
          if (!localStorage.getItem(id)) localStorage.setItem(id, JSON.stringify(seed))
        },
        [key, previous],
      ),
    true,
  )
  const q = (sel) => page.frameLocator('#phone-game').locator(sel)
  const receipt = q('.reward-actions button')
  await receipt.waitFor()
  assert.equal(await q('.dialog-head h2').innerText(), '任务奖励补发')
  assert.equal(await q('[data-reward=xp] b').innerText(), '+140')
  await q('.reward-tasks summary').tap()
  assert.deepEqual(await q('.reward-tasks b').allTextContents(), ['准点发车', '旗开得胜'])
  await receipt.tap()
  await q('[data-page=calendar]').tap()
  await q('[data-attend]').tap()
  await receipt.waitFor()
  assert.equal(await q('.dialog-head h2').innerText(), '签到成功')
  assert.equal(await q('[data-reward=xp] b').innerText(), '+20')
  await q('.dialog-head .icon-btn').tap()
  assert.ok(await q('[data-attend]').isDisabled())
  assert.equal((await read(page)).xp, 160)
  await page.reload()
  await q('.terminal').waitFor()
  await q('[data-page=tasks]').tap()
  assert.equal(await q('.reward-body').count(), 0)
  assert.ok(await q('.take-all').isDisabled())
  assert.equal((await read(page)).xp, 160)
  await page.close()
  console.log(
    'Verified itemized rollover and an independent calendar claim on touch, with no repeat after reload',
  )
}

// Sample the real animation timeline through a full ten-recruit reveal.
async function measureHub(width, height, phone = false) {
  const profile = newProfile(Date.now())
  profile.heroes.tickets = 28
  const shell = await freshPage(
    width,
    height,
    async (p) => {
      await p.emulateMedia({ reducedMotion: 'no-preference' })
      await p.addInitScript(([id, data]) => localStorage.setItem(id, JSON.stringify(data)), [key, profile])
    },
    phone,
  )
  const page = phone ? await (await shell.locator('#phone-game').elementHandle()).contentFrame() : shell
  const q = (s) => page.locator(s)
  const rows = []
  async function sample(scene, ms = 1700, delay = 500) {
    await pageReady(page)
    if (delay) await page.waitForTimeout(delay)
    const stats = await page.evaluate(async (duration) => {
      const frame = () => new Promise((done) => requestAnimationFrame(() => done(performance.now())))
      const intervals = []
      const start = await frame()
      let previous = start
      while (previous - start < duration) {
        const now = await frame()
        intervals.push(now - previous)
        previous = now
      }
      intervals.sort((a, b) => a - b)
      return {
        fps: +((1000 * intervals.length) / (previous - start)).toFixed(1),
        'P90 ms': +intervals[Math.floor(0.9 * intervals.length)].toFixed(1),
        '>60 ms': intervals.filter((n) => n > 60).length,
      }
    }, ms)
    rows.push({ viewport: width + '×' + height, scene, ...stats })
  }
  await q('.hub-cutout img').evaluate((img) => img.decode())
  await sample('大厅')
  await q('[data-page=heroes]').click()
  await q('[data-hero=swift]').click()
  await q('.showcase canvas').waitFor()
  await sample('特员模型旋转')
  await q('.look-access').click()
  await q('[data-outfit=sunrise]').click()
  await sample('服装试穿')
  await q('[data-page=hall]').click()
  await q('[data-page=draw]').click()
  await q('[data-banner=crescent]').click()
  await sample('特员招募')
  await q('.draw-ten').click()
  await sample('特员十连', 5100, 0)
  await q('.arrival-card').first().waitFor()
  await q('.arrival-footer .metal-btn').first().click()
  assert.equal(await read(page, current), null)
  await shell.close()
  return rows
}
try {
  if (process.argv.includes('--clock')) {
    await liveTicketTime()
    await calendarClaims()
  } else if (process.argv.includes('--perf')) {
    console.table([...(await measureHub(1440, 900)), ...(await measureHub(844, 390, true))])
  } else {
    await desktopViewport()
    await liveTicketTime()
    await dimensions()
    await compactStorySign()
    await calendarClaims()
    await rolloverReceipt()
    await skaterInHall()
    await wardrobe()
    await lifecycle(1366, 768, true)
    await lifecycle(960, 540)
    await finish()
    await migrationAndPrivacy()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
