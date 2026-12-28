// End-to-end UI checks using a disposable browser profile. No play loop,
// network services, simulation requests, screenshots or saved traces.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { launchBrowser } from './browser.mjs'
import { cityBoard } from '../src/maps/catalog.ts'
import { fresh, packSession, storageKey, viewKey } from '../src/ui/session.ts'
import { profileKey } from '../src/ui/hub/profileStore.ts'
import { emptyPassport } from '../src/ui/passport.ts'
import { newProfile } from '../src/ui/hub/progress.ts'
import { baseUnit } from '../src/ui/hub/heroes.ts'

const url = process.env.SMOKE_URL || pathToFileURL(resolve('地铁追逃.html')).href
const offline = url.startsWith('file:')
const browser = await launchBrowser()
const errors = []
const key = storageKey(profileKey),
  current = storageKey('current')
const sizes = [
  [1440, 900],
  [1280, 720],
  [1024, 768],
  [912, 780],
  [820, 1180],
  [768, 810],
  [600, 620],
  [390, 844],
  [320, 568],
  [844, 390],
  [568, 320],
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
      if (/^https?:/.test(r.url())) errors.push('外部请求 ' + r.url().slice(0, 72))
    })
  if (init) await init(page)
  await page.goto(url)
  return page
}
const read = (page, k = key) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), k)
const tab = async (page, index) => {
  const name = ['hall', 'tasks', 'career', 'draw', 'closet', 'story', 'heroes'][index]
  const q = (s) => page.locator(s)
  if (!(await q('.page-hall').count())) {
    if (!(await q('[data-page=hall]').isVisible()) && (await q('.reader-return').isVisible()))
      await q('.reader-return').click()
    await q('[data-page=hall]').click()
  }
  if (name !== 'hall') await q('.page-hall [data-page="' + name + '"]').click()
  if (name === 'draw') await q('[data-pool=cosmetic]').click()
  await q('.page-' + name).waitFor()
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
  // Include a resumable match, the layout with the most simultaneous controls.
  const map = cityBoard('shanghai')
  const fixture = fresh(map, map.settings, ['runner1'], 814)
  await page.evaluate(
    ([key, data]) => localStorage.setItem(key, JSON.stringify(data)),
    [current, packSession(fixture)],
  )
  await page.reload()
  await q('.continue-trip').waitFor()
  await q('.gallery-access').click()
  await q('.showcase canvas').waitFor()
  assert.equal(await q('.skill-samples button').count(), 5)
  await q('.model-prev').click()
  assert.match(await q('.figure-number').innerText(), /50 \/ 50/)
  await q('.showcase-controls button').first().click()
  await q('.showcase-controls button').last().click()
  await q('.skill-samples button').last().click()
  for (const size of sizes) {
    await viewport(size)
    await fits(page, '.model-prev,.model-next,.showcase-controls button')
  }
  await q('.figure-link').click()
  const portraits = await q('.shelf-avatar .id-portrait').evaluateAll(async (nodes) => {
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
    return [nodes.length, urls.size]
  })
  assert.deepEqual(portraits, [50, 50])
  await tab(page, 0)
  for (const size of sizes) {
    await viewport(size)
    await fits(
      page,
      '.pocket-tools button,.station-gates button,.hall-id,.hall-quick button,.actor-label button,.station-kit button,.continue-trip,.embark-city button,.launch-game,.standby-touch',
      true,
    )
    const issues = await page.evaluate(() => {
      const s = [
        '.hall-id',
        '.hall-quick',
        '.station-gates',
        '.embark',
        '.actor-tag',
        '.pocket-tools',
        '.station-kit',
      ]
      const boxes = s.map((sel) => document.querySelector(sel).getBoundingClientRect())
      const hits = []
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
    await fits(page, '.profile-actions button')
  }
  await tab(page, 4)
  await q('.switch-track button').nth(2).click()
  for (const size of sizes) {
    await viewport(size)
    await fits(page, '.wardrobe .switch-track button,.wear-actions button')
    const cards = await q('.shelf button').evaluateAll((nodes) =>
      nodes.map((el) => el.getBoundingClientRect().toJSON()),
    )
    assert.equal(cards.length, 9)
    for (const [i, a] of cards.entries())
      for (const b of cards.slice(0, i)) {
        assert.ok(
          a.x >= b.right - 1 || b.x >= a.right - 1 || a.y >= b.bottom - 1 || b.y >= a.bottom - 1,
          size.join('x') + ' overlapping items',
        )
      }
  }
  await tab(page, 3)
  for (const size of sizes) {
    await viewport(size)
    await fits(page, '.wish-options button,.all-wishes,.try-skin,.pull-one,.pull-ten,.pool-help button', true)
  }
  await q('.pull-ten').click()
  await q('.drop-SSR').first().waitFor()
  for (const size of sizes) {
    await viewport(size)
    await fits(page, '.pull-actions button,.drop-grid button', true)
  }
  await q('.pull-actions button').first().click()
  for (const size of sizes) {
    await viewport(size)
    await fits(page, '.earn-route,.pull-ten,.pull-one,.wish-options button', true)
  }
  assert.equal((await read(page)).stats.games, 0)
  await page.close()
  console.log('Verified lobby, task, collection and wish layouts at ' + sizes.length + ' sizes')
}

async function transfer(source, saved) {
  await tab(source, 2)
  await source.locator('[aria-label="生涯备份"]').click()
  const receiving = source.waitForEvent('download')
  await source.locator('.backup-actions button').first().click()
  const download = await receiving
  const chunks = []
  for await (const chunk of await download.createReadStream()) chunks.push(chunk)
  const buffer = Buffer.concat(chunks)
  await download.delete()
  assert.ok(buffer.length > 100 && buffer.length < 128 * 1024)
  const dest = await freshPage(390, 844)
  const q = (s) => dest.locator(s)
  await tab(dest, 2)
  await q('[aria-label="生涯备份"]').click()
  const before = await read(dest)
  const choose = (buffer) =>
    q('input[type=file]').setInputFiles({ name: 'test.json', mimeType: 'application/json', buffer })
  await choose(Buffer.from('{"invalid":true}'))
  await q('.backup [role=alert]').waitFor()
  assert.equal(await q('.backup .signal-btn').count(), 0)
  await choose(buffer)
  await q('.backup .overwrite').waitFor()
  assert.equal(await q('.backup-card').count(), 2)
  await q('.backup-actions').last().locator('.metal-btn').click()
  assert.deepEqual(await read(dest), before)
  await choose(buffer)
  await q('.backup .signal-btn').click()
  await dest.reload()
  await q('.hub-cutout img').waitFor()
  const p = await read(dest)
  assert.deepEqual(p, saved)
  assert.equal(await read(dest, current), null)
  await dest.close()
  console.log('Passed backup download, validation, cancellation and transfer to a separate browser profile')
}
async function lifecycle(width, height, motion = false) {
  const page = await freshPage(width, height)
  const q = (s) => page.locator(s)
  const click = (selector) => q(selector).first().click()
  const profile = () => read(page)
  await q('.launch-game').waitFor()
  assert.equal(await q('.hub-tabs').count(), 0)
  assert.deepEqual(
    (await q('.page-hall [data-page]').evaluateAll((nodes) => nodes.map((n) => n.dataset.page))).sort(),
    ['career', 'closet', 'draw', 'heroes', 'story', 'tasks'],
  )
  assert.equal(await read(page, current), null)
  const start = await profile()
  assert.equal(start.items.passes, 10)
  assert.equal(start.record.played, 0)
  await click('[aria-label="隐藏大厅界面"]')
  await q('.reveal-hud').waitFor()
  await page.keyboard.press('Escape')
  await click('[aria-label="下一张地图"]')
  assert.match(await q('.station-preview').innerText(), /羊城夜行/)
  await page.getByRole('button', { name: '玩法指南' }).click()
  assert.match(await q('.book-intro').innerText(), /羊城夜行/)
  await closeDialog(page)
  await click('.launch-game')
  assert.equal(await q('.city-options button').count(), 21)
  assert.match(await q('.city-signature').innerText(), /羊城夜行/)
  await closeDialog(page)
  await click('.checkin')
  assert.equal((await profile()).items.passes, 11)
  await q('.reward-actions').waitFor()
  assert.equal(await q('[data-reward]').count(), 4)
  assert.equal(await q('[data-reward=tickets] b').innerText(), '+1')
  assert.equal(await q('[data-reward=passes] b').innerText(), '+1')
  assert.equal(await q('[data-reward=manuals] b').innerText(), '+2')
  assert.equal(await q('[data-reward=xp] b').innerText(), '+20')
  await fits(page, '.reward-actions button')
  await page.keyboard.press('Escape')
  await q('.reward-body').waitFor({ state: 'detached' })
  await click('.checkin')
  await q('.quest-page').waitFor()
  assert.ok(await q('.take-all').isDisabled())
  assert.equal(await q('.quest').count(), 5)
  await q('.task-sections button').nth(1).click()
  assert.equal(await q('.quest').count(), 6)
  await q('.task-sections button').nth(2).click()
  assert.equal(await q('.quest').count(), 18)
  await page.getByRole('button', { name: '包围成功 前往' }).click()
  await q('.preset-tabs button').nth(1).click()
  assert.match(await q('.public-seats [aria-pressed=true]').innerText(), /追踪者 1/)
  await closeDialog(page)
  await q('.task-sections button').last().click()
  assert.equal(await q('.job-list button').count(), 21)
  await q('.job-intro button').last().click()
  assert.equal(await q('.job-list.hunter button').count(), 21)
  await click('.job-list button')
  assert.match(await q('.city-signature').innerText(), /浦江纵横/)
  await closeDialog(page)
  await tab(page, 2)
  await click('.edit-name')
  await q('.rename-form input').fill('   ')
  assert.ok(await q('.rename-form button').isDisabled())
  await q('.rename-form input').fill('天桥夜航')
  await q('.rename-form input').press('Enter')
  assert.equal((await profile()).name, '天桥夜航')
  const outside = q('.career-data .switch-track button')
  await outside.nth(2).click()
  assert.equal(await q('.tally-grid>div').count(), 16)
  await tab(page, 3)
  await q('.wish-options button').nth(1).click()
  await click('.pool-help button')
  assert.match(await q('.pull-notes').innerText(), /霓虹夜巡/)
  assert.match(await q('.rate-table').innerText(), /3%/)
  await page.keyboard.press('Escape')
  if (motion) await page.emulateMedia({ reducedMotion: 'no-preference' })
  await click('.pull-ten')
  if (motion) {
    await q('.pull-opening.gold').waitFor()
    await click('.skip-drop')
  } else assert.equal(await q('.pull-opening').count(), 0)
  await q('.pull-result').waitFor()
  assert.equal(await q('.drop-grid button').count(), 10)
  const first = await profile()
  assert.equal(first.items.passes, 1)
  assert.ok(first.items.owned.includes('violet'))
  assert.equal(first.items.total, 10)
  assert.equal(first.items.journal.length, 10)
  await click('.drop-SSR')
  assert.match(await q('.fitting-label h2').innerText(), /霓虹夜巡/)
  await click('.wear-actions .signal-btn')
  assert.deepEqual((await profile()).items.skins, { hound: 'violet' })
  assert.equal((await profile()).items.showcase, 'swift')
  await click('.wear-actions .signal-btn')
  assert.match(await q('.actor-label').innerText(), /霓虹夜巡/)
  assert.equal(await q('.hub-cutout').getAttribute('data-look'), 'violet')
  await tab(page, 1)
  assert.match(await q('.take-all').innerText(), /2/)
  await click('.take-all')
  assert.match(await q('.reward-source').innerText(), /2 项任务/)
  assert.equal(await q('[data-reward=xp] b').innerText(), '+60')
  await click('.reward-tasks summary')
  assert.equal(await q('.reward-tasks div').count(), 2)
  await click('.reward-actions button')
  assert.ok(await q('.take-all').isDisabled())
  assert.equal((await profile()).items.passes, 3)
  assert.equal((await profile()).xp, 80)
  await tab(page, 3)
  assert.ok(await q('.pull-ten').isDisabled())
  await click('.all-wishes')
  assert.equal(await q('.wish-catalog .asset-star').count(), 6)
  assert.equal(await q('.wish-catalog .asset-scene').count(), 2)
  await click('[data-wish=tide]')
  assert.match(await q('.wish-caption').innerText(), /深海环线/)
  await click('.pull-one')
  await q('.drop-grid.single button').waitFor()
  await click('.pull-actions button')
  await q('.pool-help button').last().click()
  assert.equal(await q('.journal-row').count(), 11)
  await closeDialog(page)
  await page.reload()
  await q('.hub-cutout img').evaluate((img) => img.decode())
  const saved = await profile()
  assert.equal(saved.items.wish, 'tide')
  assert.equal(saved.items.total, 11)
  assert.equal(saved.items.passes, 2)
  assert.equal(saved.items.equipped.star, 'violet')
  assert.deepEqual(saved.items.skins, { hound: 'violet' })
  assert.equal(saved.items.showcase, 'hound')
  assert.equal(saved.stats.games, 0)
  assert.equal(saved.name, '天桥夜航')
  assert.match(await q('.actor-tag').innerText(), /霓虹夜巡/)
  assert.equal(await read(page, current), null)
  if (!motion) await transfer(page, saved)
  await page.close()
  console.log('Passed missions, city setup, name change, wish, draw, equipment and reload at', width, height)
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
  await page.locator('.continue-trip').waitFor()
  const cutout = page.locator('.hub-cutout[data-look=skater]')
  await cutout.locator('img').evaluate((img) => img.decode())
  // Also exercise the breakpoints where the name moves under the side menu.
  const layouts = [...sizes, [320, 740], [540, 540], [568, 620], [768, 568], [932, 430], [834, 1194]]
  for (const clean of [false, true]) {
    if (clean) await page.getByLabel('隐藏大厅界面').click()
    for (const [width, height] of layouts) {
      await page.setViewportSize({ width, height })
      await fits(page, clean ? '.reveal-hud' : '.actor-label button,.continue-trip,.station-kit button', true)
      const issues = await cutout.evaluate((art) => {
        const box = art.getBoundingClientRect()
        const bad = []
        if (box.top < 0 || box.bottom > innerHeight || box.left < 0 || box.right > innerWidth)
          bad.push('crop')
        if (getComputedStyle(art).maskImage !== 'none') bad.push('gradient')
        // Lower legs, both shoes, deck and trucks fill the lowest third of this image.
        const controls = '.actor-tag,.station-kit,.timetable,.reveal-hud'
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
  const page = await freshPage(1280, 720, async (page) => {
    await page.addInitScript(
      ([key, p]) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(p))
      },
      [key, p],
    )
  })
  const q = (s) => page.locator(s)
  const click = (s) => q(s).first().click()
  await click('.standby-touch')
  assert.equal(await q('.standby-grid button').count(), 5)
  assert.equal(await q('[data-standby=moon]').count(), 0)
  await click('[data-standby=medic]')
  await q('.standby-actions .signal-btn').click()
  assert.equal((await read(page)).items.showcase, 'medic')
  assert.equal(await q('.hub-cutout').getAttribute('data-look'), 'medic')
  await click('.hall-promo')
  await click('.all-wishes')
  const tiles = q('.wish-catalog button')
  assert.equal(await tiles.count(), 8)
  await q('.wish-catalog img').evaluateAll((nodes) => Promise.all(nodes.map((img) => img.decode())))
  await click('[data-wish=skin-ace]')
  await click('.try-skin')
  await q('.model-stage canvas[data-look=skin-ace]').waitFor()
  assert.deepEqual((await read(page)).items.skins, {})
  await click('.model-next')
  await q('.model-stage canvas[data-look=guard]').waitFor()
  await click('.model-prev')
  await q('.model-stage canvas[data-look=skin-ace]').waitFor()
  await closeDialog(page)
  await tab(page, 4)
  for (const id of ['sunrise', 'skin-lucky', 'skin-ace']) {
    await click('[data-id=' + id + ']')
    await click('.wear-actions .signal-btn')
    assert.equal(await q('[data-id=' + id + '] .equipped-chip').count(), 1)
    assert.equal((await read(page)).items.showcase, 'medic')
  }
  assert.equal(await q('.shelf-star .equipped-chip').count(), 3)
  const next = await read(page)
  assert.deepEqual(next.items.skins, { swift: 'sunrise', lucky: 'skin-lucky', ace: 'skin-ace' })
  assert.deepEqual(next.heroes, p.heroes)
  await click('.wear-actions .signal-btn')
  await page.reload()
  await q('.hub-cutout[data-look=skin-ace] img').evaluate((img) => img.decode())
  assert.match(await q('.actor-label').innerText(), /午夜牌局/)
  await click('.actor-label button')
  await q('.hero-id-banner [data-look=skin-ace]').waitFor()
  await click('.figure-actions .gallery-access')
  await q('.model-stage canvas[data-look=skin-ace]').waitFor()
  await closeDialog(page)
  await click('.look-access')
  await click('.wear-actions .metal-btn')
  assert.deepEqual((await read(page)).items.skins, { swift: 'sunrise', lucky: 'skin-lucky' })
  await tab(page, 0)
  assert.equal(await q('.hub-cutout').getAttribute('data-look'), 'ace')
  await click('.hall-id')
  await q('.pass-hero[data-look=ace] img').evaluate((img) => img.decode())
  await click('.profile-links .profile-edit')
  await click('.standby .switch-track button:first-child')
  await click('[data-standby=lucky]')
  await click('.standby-actions .signal-btn')
  assert.equal(await q('.hub-cutout').getAttribute('data-look'), 'skin-lucky')
  assert.equal((await read(page)).items.passes, 10)
  assert.equal(await read(page, current), null)
  const map = cityBoard('shanghai')
  const fixture = fresh(map, map.settings, ['runner1'], 814)
  assert.equal(fixture.s.players[0].role, 'swift')
  await page.evaluate(
    ([key, data]) => localStorage.setItem(key, JSON.stringify(data)),
    [current, packSession(fixture)],
  )
  await page.reload()
  await click('.continue-trip')
  await q('.primary.big').waitFor()
  await q('canvas.figures[data-look=sunrise]').first().waitFor()
  await q('.face[data-look=sunrise]').first().waitFor()
  assert.equal(await q('canvas.figures[data-look=skin-lucky]').count(), 0)
  assert.equal((await read(page)).items.showcase, 'lucky')
  await page.close()
  console.log(
    'Verified independent wardrobe, lobby choices, 3D try-on, reload and original outfit restoration',
  )
}
async function finish() {
  const board = cityBoard('上海')
  const fixture = fresh(board, board.settings, ['hunter' + board.settings.hunters], 218)
  fixture.s.turn = fixture.s.players.length - 1
  fixture.s.round = fixture.s.settings.rounds
  fixture.elapsedMs = 90000
  const p = newProfile(Date.now())
  p.items.pieces = 61
  const page = await freshPage(390, 844, async (page) => {
    await page.addInitScript(
      ({ current, key, match, p }) => {
        if (localStorage.getItem(current)) return
        localStorage.setItem(current, JSON.stringify(match))
        localStorage.setItem(key, JSON.stringify(p))
      },
      { current, key, match: packSession(fixture), p },
    )
  })
  const q = (s) => page.locator(s)
  const click = (selector) => q(selector).first().click()
  await q('.continue-trip').waitFor()
  await tab(page, 4)
  await q('.switch-track button').nth(2).click()
  await click('[data-id="lagoon"]')
  await click('.wear-actions .signal-btn')
  await click('.confirm-swap .metal-btn')
  assert.equal((await read(page)).items.pieces, 61)
  await click('.wear-actions .signal-btn')
  await click('.confirm-swap .signal-btn')
  assert.match(await q('.reward-source').innerText(), /消耗 60 星屑/)
  assert.match(await q('[data-reward=item]').innerText(), /骰子/)
  await click('.reward-actions button')
  assert.equal((await read(page)).items.pieces, 1)
  await click('.wear-actions .signal-btn')
  assert.equal((await read(page)).items.equipped.die, 'lagoon')
  await tab(page, 0)
  await click('.continue-trip')
  async function seePlayer() {
    await q('.primary.big').waitFor()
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
  await page.reload()
  await seePlayer()
  await click('.home-brand')
  await q('.continue-trip').waitFor()
  const elapsed = (await read(page, current)).elapsedMs
  await page.waitForTimeout(200)
  assert.equal((await read(page, current)).elapsedMs, elapsed)
  assert.equal((await read(page)).stats.games, 0)
  await click('.continue-trip')
  await seePlayer()
  // A single fixed end-of-round wait triggers the real result transition.
  await click('.primary.big')
  await q('.rolled-face[data-skin=lagoon]').waitFor()
  assert.equal(Number(await q('.rolled-face').innerText()), (await read(page, current)).s.die)
  await click('.action-options button:last-child')
  await click('.primary.go')
  assert.match(await q('.reward-body').innerText(), /第一班车/)
  assert.equal(await q('[data-reward=chips] b').innerText(), '+2')
  assert.equal(await q('[data-reward=xp] b').innerText(), '+140')
  await click('.reward-actions button')
  await q('.match-gains').waitFor()
  const recorded = await read(page)
  assert.equal(recorded.record.played, 1)
  assert.equal(recorded.matches[0].id, fixture.runId)
  assert.equal(recorded.matches[0].result, 'win')
  assert.equal(recorded.items.passes, 11)
  assert.equal(recorded.xp, 140)
  assert.ok(recorded.matches[0].badges.includes('第一班车'))
  await page.reload()
  await q('.match-gains').waitFor()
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
  await click('.continue-trip')
  await q('.match-gains').waitFor()
  assert.equal((await read(page)).items.passes, 11)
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
  const page = await freshPage(390, 844, async (p) =>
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
  await q('.continue-trip').waitFor()
  const data = await read(page)
  assert.equal(data.xp, 450)
  assert.equal(data.record.miles, 77)
  assert.equal(data.stats.games, 0)
  assert.equal(data.record.boards[0], m.id)
  await q('.continue-trip').click()
  await q('.handover').waitFor()
  assert.equal(await q('.board').count(), 0)
  await q('.handover .primary').click()
  await q('.home-brand').click()
  assert.equal(await page.evaluate((k) => sessionStorage.getItem(k), viewKey), '0')
  await page.reload()
  await q('.continue-trip').click()
  await q('.handover').waitFor()
  assert.equal(await q('.board').count(), 0)
  assert.equal((await read(page)).record.played, 4)
  assert.deepEqual(await read(page, storageKey('passport')), passport)
  await page.close()
  const memory = await freshPage(390, 844, async (p) =>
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
  assert.match(await memory.locator('.reward-actions').innerText(), /仅本次打开/)
  await memory.locator('.reward-actions button').click()
  await tab(memory, 3)
  await memory.locator('.pull-ten').click()
  await memory.locator('.pull-result').waitFor()
  await memory.locator('.pull-actions button').first().click()
  assert.ok(await memory.locator('.pull-one').isEnabled())
  assert.ok(await memory.locator('.pull-ten').isDisabled())
  await memory.close()
  console.log('Passed old profile, hidden hotseat handover and unavailable storage checks')
}
// Sample the animation as seen by the page, including the transitions
// between train doors, the SSR spotlight and the ten result cards.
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
  await q('[data-page=tasks]').tap()
  await q('.quest.complete button').first().tap()
  await receipt.waitFor()
  assert.equal(await q('.dialog-head h2').innerText(), '签到成功')
  assert.equal(await q('[data-reward=xp] b').innerText(), '+20')
  await q('.dialog-head .icon-btn').tap()
  await q('.quest.claimed button').waitFor()
  assert.ok(await q('.take-all').isDisabled())
  assert.equal((await read(page)).xp, 160)
  await page.reload()
  await q('.terminal').waitFor()
  await q('[data-page=tasks]').tap()
  assert.equal(await q('.reward-body').count(), 0)
  assert.ok(await q('.take-all').isDisabled())
  assert.equal((await read(page)).xp, 160)
  await page.close()
  console.log('Verified itemized rollover and a single task claim on touch, with no repeat after reload')
}

async function measureHub(width, height, phone = false) {
  const shell = await freshPage(
    width,
    height,
    (p) => p.emulateMedia({ reducedMotion: 'no-preference' }),
    phone,
  )
  const page = phone ? await (await shell.locator('#phone-game').elementHandle()).contentFrame() : shell
  const q = (s) => page.locator(s)
  const rows = []
  async function sample(scene, ms = 1700, delay = 500) {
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
  await q('.gallery-access').click()
  await q('.showcase canvas').waitFor()
  await q('.showcase-controls button').last().click()
  await sample('模型跑动')
  await closeDialog(page)
  await q('[data-page=draw]').click()
  await q('[data-pool=runner]').click()
  await sample('特员招募')
  await q('.recruit-buttons .pull-ten').click()
  await sample('特员十连', 5100, 0)
  await q('.arrival-card').first().waitFor()
  await q('.arrival-footer .metal-btn').first().click()
  await q('[data-pool=cosmetic]').click()
  await q('.wish-options button').nth(1).click()
  await sample('心愿寻访')
  await q('.pull-ten').click()
  await sample('外观十连', 4600, 0)
  await q('.drop-SSR').first().waitFor()
  assert.equal(await read(page, current), null)
  await shell.close()
  return rows
}
try {
  if (process.argv.includes('--perf')) {
    console.table([...(await measureHub(1440, 900)), ...(await measureHub(844, 390, true))])
  } else {
    await dimensions()
    await rolloverReceipt()
    await skaterInHall()
    await wardrobe()
    await lifecycle(1366, 768, true)
    await lifecycle(320, 600)
    await finish()
    await migrationAndPrivacy()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
