// Real UI, disposable browser contexts. Each battle uses a stationary position
// or a single final human action. No matches are simulated and no traces saved.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { launchBrowser } from './browser.mjs'
import { boards, cityBoard } from '../src/maps/catalog.ts'
import { cityScene } from '../src/ui/hub/cities.ts'
import { roles } from '../src/game/roles.ts'
import { reachFor, withinStops } from '../src/game/sight.ts'
import { network } from '../src/game/rail.ts'
import { fresh, packSession, storageKey, resumeSession } from '../src/ui/session.ts'
import { profileKey } from '../src/ui/hub/profileStore.ts'
import { newProfile } from '../src/ui/hub/progress.ts'
import { transmissions } from '../src/ui/hub/transmissions.ts'
import { stages, tutorialParts } from '../src/ui/hub/campaign.ts'
import { heroIds, starterHeroes } from '../src/ui/hub/heroes.ts'

const url = process.env.SMOKE_URL || pathToFileURL(resolve('地铁追逃.html')).href
const offline = url.startsWith('file:')
const browser = await launchBrowser()
const errors = []
const key = storageKey(profileKey),
  current = storageKey('current')
const defaults = { width: 1366, height: 768 }
async function open({ phone = false, viewport = defaults, init, motion = false } = {}) {
  const page = await browser.newPage({
    viewport,
    hasTouch: phone,
    isMobile: phone,
    screen: viewport,
    reducedMotion: motion ? 'no-preference' : 'reduce',
    offline,
  })
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('Too many active WebGL contexts'))
      errors.push(m.text().slice(0, 170))
  })
  if (offline)
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push('External request')
    })
  if (init)
    await page.addInitScript((entries) => {
      if (localStorage.getItem(entries[0][0])) return
      for (const [key, value] of entries) localStorage.setItem(key, JSON.stringify(value))
    }, init)
  await page.goto(url)
  const surface = phone ? page.frameLocator('#phone-game') : page
  const q = (selector) => surface.locator(selector)
  const tap = async (selector) => {
    const locator = q(selector).first()
    if (phone) await locator.tap()
    else await locator.click()
  }
  const click = async (selector) => {
    if (selector.startsWith('[data-page=') && selector !== '[data-page=hall]') {
      await q('.terminal').waitFor()
      if (!(await q('.page-hall').count())) {
        if (!(await q('[data-page=hall]').isVisible()) && (await q('.reader-return').isVisible()))
          await tap('.reader-return')
        await tap('[data-page=hall]')
      }
    }
    await tap(selector)
  }
  const read = (name = key) => q('body').evaluate((_, id) => JSON.parse(localStorage.getItem(id)), name)
  await q('.terminal').waitFor()
  return { page, q, click, read }
}
async function maps() {
  const { page, q, click } = await open()
  const seen = new Set()
  for (const { board: m } of boards) {
    const art = q('.terminal-art.city-art')
    await art.evaluate((img) => img.decode())
    const location = await art.getAttribute('data-city')
    assert.equal(location, m.id)
    assert.equal(await art.evaluate((img) => img.naturalWidth > 640), true)
    const src = await art.evaluate((img) => img.currentSrc)
    assert.ok(!seen.has(src))
    seen.add(src)
    if (!offline) assert.ok(src.endsWith('/' + cityScene(m.id).file))
    assert.ok((await q('.station-preview').innerText()).includes(m.title))
    assert.ok(!(await q('.station-preview').innerText()).includes(m.name))
    assert.equal(await q('.station-preview').getAttribute('aria-label'), '选择地图 · ' + m.title)
    if (seen.size < boards.length) await click('[aria-label="下一张地图"]')
  }
  await page.reload()
  assert.equal(await q('.terminal-art.city-art').getAttribute('data-city'), boards.at(-1).id)
  await click('.station-preview')
  const picker = await q('.city-options').innerText()
  for (const { board: m } of boards) {
    assert.ok(picker.includes(m.title), m.title)
    assert.ok(!picker.includes(m.name), m.name)
  }
  await page.close()
  console.log('Verified 21 loaded backgrounds, title-only labels and map persistence')
}
// A regression check for this approved pose. Two separate columns of
// opaque pixels lead to the shoes, the deck joins them, and wheels sit
// below. Check the actual decoded assets shipped at both sizes.
async function skaterSilhouette(img, thumb) {
  const result = await img.evaluate(async (full, source) => {
    const small = new Image()
    small.src = source
    await Promise.all([small.decode(), full.decode()])
    function scan(image) {
      const canvas = document.createElement('canvas')
      const w = (canvas.width = image.naturalWidth)
      const h = (canvas.height = image.naturalHeight)
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(image, 0, 0)
      const alpha = ctx.getImageData(0, 0, w, h).data
      function coverage(y, left, right) {
        const row = Math.floor(y * h) * w
        let solid = 0
        for (let x = Math.floor(left * w); x < right * w; x++) if (alpha[(row + x) * 4 + 3] > 128) solid++
        return solid / w
      }
      const split = [0.64, 0.74, 0.82, 0.88, 0.96].every(
        (y) => coverage(y, 0, 0.45) > 0.055 && coverage(y, 0.55, 1) > 0.055 && coverage(y, 0.45, 0.55) < 0.01,
      )
      return { split, board: coverage(0.93, 0.2, 0.75) > 0.49, width: w }
    }
    return { original: scan(full), small: scan(small), url: full.currentSrc }
  }, thumb)
  assert.deepEqual(result.original, { split: true, board: true, width: 1024 })
  assert.ok(result.small.split && result.small.board)
  if (offline) assert.ok(result.url.startsWith('blob:') && thumb.startsWith('blob:'))
  else if (new URL(thumb).pathname.includes('/faces/')) {
    assert.match(new URL(result.url).search, /^\?v=[a-f0-9]{12}$/)
    assert.equal(new URL(result.url).search, new URL(thumb).search)
  }
}

async function rosterNavigation(phone) {
  const { page, q, click } = await open({ phone, viewport: phone ? { width: 844, height: 390 } : defaults })
  const cards = q('.hero-shelf-scroll .file-card')
  const shelf = q('.hero-shelf-scroll')
  const left = () => shelf.evaluate((el) => el.scrollLeft)
  const focused = () => q('.file-card:focus').getAttribute('data-hero')
  await click('[data-page=heroes]')
  await cards.first().waitFor()
  assert.equal(await q('.hero-reader').count(), 0)
  assert.equal(await cards.count(), heroIds.length)
  const layout = await shelf.evaluate((node) => {
    const views = Array.from(node.querySelectorAll('.file-card'), (b) => b.getBoundingClientRect())
    const box = node.getBoundingClientRect()
    return {
      rows: new Set(views.map((v) => Math.round(v.top))).size,
      cols: new Set(views.map((v) => Math.round(v.left))).size,
      outside: views.some((v) => v.top < box.top - 1 || v.bottom > box.bottom + 1),
      half: views.some((v) => v.left < box.right - 1 && v.right > box.right + 1),
      width: box.width,
    }
  })
  assert.equal(layout.rows, 2)
  assert.equal(layout.cols, Math.ceil(heroIds.length / 2))
  assert.ok(!layout.outside && !layout.half && layout.width > page.viewportSize().width * 0.84)
  const ids = await cards.evaluateAll((nodes) => nodes.map((b) => b.dataset.hero))
  assert.deepEqual(new Set(ids), new Set(heroIds))
  assert.ok(ids.slice(0, starterHeroes.length).every((id) => starterHeroes.includes(id)))
  await click('[aria-label=下一组特员]')
  assert.ok((await left()) > layout.width * 0.9)
  await click('[aria-label=上一组特员]')
  assert.equal(await left(), 0)
  await q('.file-nav input').press('End')
  await q('[aria-label=下一组特员]:disabled').waitFor()
  assert.equal(
    await q('.file-card')
      .last()
      .evaluate(
        (el) =>
          el.getBoundingClientRect().right <=
          el.closest('.hero-shelf-scroll').getBoundingClientRect().right + 1,
      ),
    true,
  )
  await click('.file-card:last-child')
  await q('.hero-reader').waitFor()
  if (phone) await click('.reader-return')
  else await page.keyboard.press('Escape')
  await shelf.waitFor()
  assert.equal(await q('.hero-reader').count(), 0)
  assert.equal(await focused(), ids.at(-1))
  assert.ok((await left()) > layout.width)
  if (!phone) {
    await page.keyboard.press('Home')
    assert.equal(await focused(), ids[0])
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowDown')
    assert.equal(await focused(), ids[3])
    await page.keyboard.press('End')
    assert.equal(await focused(), ids.at(-1))
    await page.keyboard.press('Home')
    const box = await shelf.boundingBox()
    await page.mouse.move(box.x + box.width * 0.72, box.y + 36)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.35, box.y + 36, { steps: 6 })
    await page.mouse.up()
    assert.equal(await q('.hero-reader').count(), 0)
    const from = await left()
    assert.ok(from > 200)
    await page.mouse.wheel(0, 180)
    await page.waitForFunction((old) => document.querySelector('.hero-shelf-scroll').scrollLeft > old, from)
    assert.ok((await left()) > from)
  }
  await q('[aria-label=特员排序]').selectOption('code')
  assert.equal(await left(), 0)
  assert.deepEqual(await cards.evaluateAll((nodes) => nodes.map((b) => b.dataset.hero)), heroIds)
  await q('[aria-label=按阵营筛选]').selectOption('hunter')
  assert.equal(await cards.count(), heroIds.filter((id) => roles[id].side === 'hunter').length)
  await q('[aria-label=搜索特员或技能]').fill('只查不存在的人')
  await click('.roster-shelf .empty-log button')
  assert.equal(await cards.count(), heroIds.length)
  await q('[aria-label=搜索特员或技能]').fill('滑轮')
  await click('[data-hero=skater]')
  await q('.portrait-inspect').waitFor()
  await click('.reader-return')
  assert.equal(await q('[aria-label=搜索特员或技能]').inputValue(), '滑轮')
  if (phone) {
    // In a rotated iframe the physical gesture is vertical, yet it should
    // still move along the array of columns. Check native scrolling, not just
    // the page controls or an injected scrollLeft change.
    await q('[aria-label=搜索特员或技能]').fill('')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.locator('#root[data-layout=rotated]').waitFor()
    const { x, y, width, height } = await shelf.boundingBox()
    const session = await page.context().newCDPSession(page)
    const touch = (type, at) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: at ? [{ id: 1, x: x + width * 0.68, y: y + height * at }] : [],
      })
    await touch('touchStart', 0.78)
    for (let step = 1; step <= 8; step++) await touch('touchMove', 0.78 - step * 0.06)
    await touch('touchEnd')
    await q('[aria-label=上一组特员]:enabled').waitFor()
    assert.ok((await left()) > 0)
    assert.equal(await q('.hero-reader').count(), 0)
    await session.detach()
  }
  await page.close()
  console.log(
    'Verified two-row roster, navigation, scrolling, filters and focus return on',
    phone ? 'touch' : 'desktop',
  )
}

async function dossierControls() {
  const { page, q, click } = await open()
  await click('[data-page=heroes]')
  for (const id of ['radar', 'skater']) {
    await click('[data-hero=' + id + ']')
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [768, 1024],
      [568, 320],
      [844, 390],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height })
      const targets = q(
        '.hero-id-banner .portrait-inspect span, .hero-id-banner .figure-actions button, .reader-return',
      )
      const issues = await targets.evaluateAll((views) =>
        views.flatMap((el) => {
          const r = el.getBoundingClientRect()
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
          return hit?.closest('button') === el.closest('button') ? [] : [el.outerHTML.slice(0, 110)]
        }),
      )
      assert.deepEqual(issues, [], id + ' ' + width + '×' + height)
      if (id === 'skater' && height > width) {
        const panel = await q('.hero-id-banner').boundingBox()
        const art = await q('.hero-id-banner > .costume-art').boundingBox()
        assert.ok(Math.min(art.height, art.width * 1.5) > panel.height * 0.55)
      }
      await click('.portrait-inspect span')
      await q('.portrait-stage img:not(.previous-art)').evaluate((img) => img.decode())
      await click('.portrait-close')
    }
    await click('.reader-return')
  }
  await page.close()
  console.log('Verified portrait and outfit button hit areas at six window sizes')
}

async function dossier() {
  const { q, page, click } = await open()
  await click('[data-page=heroes]')
  assert.equal(await q('.hero-reader').count(), 0)
  await q('[aria-label=特员排序]').selectOption('code')
  await click('[data-hero=swift]')
  for (const id of heroIds) {
    const owner = q('.hero-reader')
    assert.equal(await owner.getAttribute('data-reader'), id)
    await q('.hero-id-banner .costume-art > img:not(.previous-art)').evaluate((i) => i.decode())
    assert.equal(await q('.hero-id-banner .costume-art').getAttribute('data-look'), id)
    assert.equal(
      await q('.hero-id-copy .insignia.' + (roles[id].side === 'runner' ? 'flight' : 'pursuit')).count(),
      1,
    )
    assert.equal(await q('.vital-stats > div').count(), 4)
    assert.equal(
      Number(await q('[data-stat=静态视野] strong').innerText()),
      reachFor(id, boards[0].board).sight,
    )
    await click('[aria-label=下一位特员]')
  }
  await click('.reader-return')
  const thumb = await q('[data-hero=skater] .face').evaluate(
    (el) => getComputedStyle(el).backgroundImage.match(/url\(["']?([^"')]+)/)[1],
  )
  await click('[data-hero=skater]')
  const figure = await q('.hero-id-banner > .costume-art').boundingBox()
  const nameplate = await q('.hero-id-copy').boundingBox()
  assert.ok(figure.y + figure.height <= nameplate.y, 'Full-length art overlaps the name')
  await click('.portrait-inspect')
  const picture = q('.portrait-stage .costume-art')
  await skaterSilhouette(picture.locator('img:not(.previous-art)'), thumb)
  const bounds = await picture.boundingBox()
  assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= defaults.height)
  assert.equal(await picture.getAttribute('data-look'), 'skater')
  await click('.portrait-zoom')
  assert.ok((await picture.boundingBox()).height > defaults.height)
  await page.keyboard.press('ArrowRight')
  assert.equal(await picture.getAttribute('data-look'), heroIds[heroIds.indexOf('skater') + 1])
  assert.equal(await q('.portrait-zoom').getAttribute('aria-pressed'), 'false')
  await page.keyboard.press('Escape')
  await q('.portrait-view').waitFor({ state: 'detached' })
  assert.equal(await q('.hero-reader').getAttribute('data-reader'), 'skater')
  await click('.reader-return')
  await click('[data-hero=radar]')
  for (const { board: map } of boards) {
    const view = reachFor('radar', map)
    await q('select[aria-label=预览地图]').selectOption(map.id)
    assert.equal(await q('select[aria-label=预览地图] option:checked').innerText(), map.title)
    assert.equal(Number(await q('[data-stat=投放上限] strong').innerText()), view.cast)
    const origin = map.exits[0]
    await q('select[aria-label=视野演示站]').selectOption(origin)
    const cells = await q('.reach-numbers strong').allInnerTexts()
    assert.deepEqual(
      cells.map(Number),
      [view.sight, view.cast].map((r) => withinStops(map, origin, r).size),
    )
  }
  await click('.dossier-tabs button:nth-child(3)')
  assert.equal(await q('.bond-options button').count(), 5)
  await click('.bond-options button:last-child')
  assert.equal(await q('.bond-partners button').count(), 4)
  await click('.bond-partners button:first-child')
  assert.equal(await q('.hero-reader').getAttribute('data-reader'), 'infra')
  await click('.dossier-tabs button:last-child')
  assert.match(await q('.growth-plan').innerText(), /缺 23/)
  assert.match(await q('.chip-calendar').innerText(), /11 个参战日/)
  assert.match(await q('.supply-note').first().innerText(), /120 抽/)
  await click('.grade-goals button:nth-child(2)')
  assert.match(await q('.chip-calendar').innerText(), /今天/)
  assert.match(await q('.growth-plan').innerText(), /缺 2/)
  await click('[data-page=tasks]')
  assert.match(await q('.chip-bonus').innerText(), /下一局结算 \+2/)
  await page.close()
  console.log(
    'Verified data for 50 dossiers, graph projection on 21 maps, organization links and material plans',
  )
}

async function recruitment() {
  const { page, q, click, read } = await open()
  await click('[data-page=heroes]')
  const cards = q('.hero-grid [data-hero]')
  assert.equal(await cards.count(), heroIds.length)
  await click('.own-switch button:nth-child(2)')
  assert.equal(await cards.count(), starterHeroes.length)
  await click('.own-switch button:nth-child(3)')
  assert.equal(await cards.count(), heroIds.length - starterHeroes.length)
  await click('[data-hero=crane]')
  assert.equal(await q('.promote').count(), 0)
  await click('.reader-actions .signal-btn')
  assert.equal(await q('[data-pool=runner]').getAttribute('aria-pressed'), 'true')
  await click('[data-pool=hunter]')
  assert.equal(await q('[data-pool=hunter]').getAttribute('aria-pressed'), 'true')
  await click('[data-pool=cosmetic]')
  assert.equal(await q('.recruit-buttons').count(), 0)
  await click('[data-pool=runner]')
  await click('[aria-label=下一位招募目标]')
  assert.equal((await read()).heroes.target.runner, 'tide')
  await click('[aria-label=上一位招募目标]')
  await click('.recruit-buttons .pull-ten')
  assert.equal(await q('.arrival-card').count(), 10)
  assert.ok((await q('.arrival-card.on-target').count()) >= 2)
  const first = await read()
  const hero = first.heroes.units.crane
  assert.ok(hero.copies >= 1 && hero.level === 1)
  assert.ok(first.heroes.journal.every((drop) => roles[drop.id].side === 'runner'))
  assert.equal(first.heroes.tickets, 0)
  assert.equal(first.items.passes, 10)
  await click('.review-ticket')
  assert.equal(await q('.ticket-tabs button').count(), 10)
  // A live full-screen blur behind the animated ticket forces expensive
  // repainting, especially at desktop resolutions.
  assert.equal(await q('.veil:has(.admission)').evaluate((el) => getComputedStyle(el).backdropFilter), 'none')
  for (const [index, drop] of first.heroes.journal.slice().reverse().entries()) {
    assert.equal(await q('.spot-copy h1').innerText(), roles[drop.id].name)
    assert.equal(
      await q('.ticket-tabs button[aria-pressed=true]').getAttribute('aria-label'),
      '第 ' + (index + 1) + ' 张 · ' + roles[drop.id].name,
    )
    await click('.next-ticket')
  }
  assert.deepEqual(await read(), first)
  await click('.arrival-footer .signal-btn')
  assert.ok(await q('.promote').isDisabled(), 'A ten-draw cannot skip daily training')
  assert.equal(first.heroes.chips, 0)
  await page.close()
  console.log('Verified owned and missing heroes, pool separation, ten draws and training restrictions')
}

async function upgrade({ page, click, read, q }) {
  await click('[data-page=draw]')
  await click('.recruit-buttons .pull-ten')
  const first = await read(),
    hero = first.heroes.units.crane
  await click('.arrival-footer .signal-btn')
  assert.ok(await q('.promote').isEnabled())
  await click('.promote')
  await click('.advance-confirm + .dialog-foot .primary')
  await q('.level-flash').waitFor()
  await click('.dialog-foot .primary')
  const { heroes: h } = await read()
  assert.deepEqual(h.units.crane, { level: 2, copies: hero.copies - 1, ability: roles.crane.org })
  assert.equal(h.manuals, first.heroes.manuals - 10)
  assert.equal(h.chips, 0)
  await page.reload()
  await click('[data-page=heroes]')
  await click('[data-hero=crane]')
  assert.equal((await read()).heroes.units.crane.ability, roles.crane.org)
  await click('.dossier-tabs button:nth-child(2)')
  assert.equal(await q('.skill-track button').count(), 5)
  assert.ok(await q('.make-default').isDisabled())
  await click('.skill-track button:last-child')
  assert.equal(await q('.make-default').count(), 0)
  assert.match(await q('.tech-detail').innerText(), /5 级解锁/)
  console.log('Verified upgrade after first real rewards, skill locks and reload')
}

async function ticketScreen() {
  const { page, q, click, read } = await open({
    phone: true,
    motion: true,
    viewport: { width: 844, height: 390 },
  })
  await click('[data-page=draw]')
  for (const pool of ['runner', 'hunter']) {
    await click('[data-pool=' + pool + ']')
    await q('.pool-painting').evaluate((el) => el.decode())
    assert.ok(await q('.pool-painting').evaluate((el) => el.naturalWidth > 1000))
  }
  await click('.recruit-buttons .pull-ten')
  await click('.rail-ticket')
  await q('.ticket-tabs').waitFor()
  const recorded = await read()
  const last = recorded.heroes.journal[0]
  await click('.ticket-tabs button:last-child')
  assert.equal(await q('.spot-copy h1').innerText(), roles[last.id].name)
  await click('.rewind-ticket')
  await click('.admission .skip-drop')
  await q('.arrival-card').last().waitFor()
  assert.equal(await q('.arrival-card').count(), 10)
  const allVisible = await q('.arrivals').evaluate(
    (el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1,
  )
  assert.ok(allVisible, 'Ten results and the reward buttons fit together in landscape')
  await click('.review-ticket')
  await click('.admission .skip-drop')
  await click('.arrival-footer .metal-btn')
  assert.deepEqual(await read(), recorded)
  await page.reload()
  await q('.terminal').waitFor()
  assert.deepEqual(await read(), recorded)
  await page.close()
  console.log('Verified landscape ticket validation, individual cards, skipping, replay and once-only charge')
}

async function chapterBrowser(phone) {
  const profile = newProfile(Date.now())
  profile.story = { lesson: 4, flags: Object.fromEntries(stages.map((t) => [t.id, 7])) }
  const viewport = phone ? { width: 844, height: 390 } : defaults
  const { page, q, click, read } = await open({ phone, viewport, init: [[key, profile]] })
  await click('[data-page=story]')
  for (let n = 0; n < 8; n++) {
    await click('[data-chapter="' + n + '"]')
    const ops = stages.filter((t) => t.chapter === n)
    const count = ops.length || 4
    assert.equal(await q('.station-path button').count(), count)
    assert.equal(await q('.station-path .passed').count(), count)
    for (let i = 0; i < count; i++) {
      const t = ops[i]
      await click(t ? '[data-stage="' + t.id + '"]' : '[data-lesson="' + i + '"]')
      assert.equal(await q('.operation-title i').innerText(), t?.id ?? '0-' + (i + 1))
      if (t) {
        assert.ok((await q('.chapter-art').innerText()).includes(cityBoard(t.city).title))
        assert.ok(!(await q('.story-main').innerText()).includes(t.city))
        assert.equal(await q('.transit-goals li.complete').count(), 3)
        assert.match(await q('.access-pass').innerText(), /已领取/)
      }
      const fits = await q('.operation-map').evaluate((el) => {
        const rect = el.getBoundingClientRect()
        const tags = [
          ...el.querySelectorAll(
            '.station-path button>span,.station-path button>i,.station-path button small,.read-scene',
          ),
        ]
        return tags.every((t) => {
          const bounds = t.getBoundingClientRect()
          const top = document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
          return (
            bounds.left >= rect.left - 1 &&
            bounds.right <= rect.right + 1 &&
            top?.closest('button') === t.closest('button')
          )
        })
      })
      assert.ok(fits, 'route controls reachable for ' + (t?.id ?? i) + ' at ' + viewport.width)
    }
    assert.equal(await q('.read-scene:enabled').count(), 2)
    if (!phone)
      for (const [i, chat] of transmissions[n].entries()) {
        await q('.read-scene').nth(i).click()
        for (const [j, line] of chat.lines.entries()) {
          const text = await q('.transcript-line').innerText()
          assert.ok(text.includes(line) && text.includes(roles[chat.voices[j % 2]].name))
          await click('.advance-line')
        }
        assert.equal(await q('.chapter-comm').count(), 0)
      }
  }
  assert.deepEqual((await read()).story, profile.story)
  await page.close()
  console.log('Verified all story nodes and transmission playback at', viewport.width, viewport.height)
}

async function finishLessons({ page, q, click, read }, phone = false, start = 0) {
  const stages = []
  const visited = []
  const saved = await read(current)
  for (let i = 0; i < 50; i++) {
    await q('[data-coached], .finish-lesson, .reward-actions').first().waitFor()
    const action = await q('.academy').getAttribute('data-step')
    const part = Number(await q('.academy').getAttribute('data-part'))
    visited.push(action)
    if (action === 'done') {
      stages.push(part)
      assert.equal((await read()).story.lesson, part + 1)
      if (part === 3) {
        if (start !== 3) {
          assert.match(await q('.reward-body').innerText(), /飞影同名卡/)
          assert.equal(await q('[data-reward=chips] b').innerText(), '+1')
          assert.equal(await q('[data-reward=manuals] b').innerText(), '+5')
          assert.equal(await q('[data-reward=tickets] b').innerText(), '+5')
          await click('.reward-actions button')
        } else assert.equal(await q('.reward-body').count(), 0)
        assert.match(await q('.final-pass').innerText(), /多数突围/)
        assert.match(await q('.arrival-count strong').innerText(), /2\s*\/\s*3/)
        assert.equal(await q('.lesson-prize').count(), start === 3 ? 0 : 1)
        assert.ok(await q('.lesson-result').evaluate((el) => el.scrollHeight <= el.clientHeight + 2))
      }
      await click('.finish-lesson')
      if (part === 3) break
      continue
    }
    assert.equal(await q('[data-coached]').count(), 1)
    await q('.coach-mask[data-ready="true"]').waitFor()
    assert.doesNotMatch(await q('#coach-copy').innerText(), /伪随机|固定|预设|必定掷|种子/)
    const position = await q('[data-coached]').evaluate((el) => {
      const box = (sel) => document.querySelector(sel).getBoundingClientRect()
      const h = box('.coach-hole'),
        note = box('.coach-card'),
        t = el.getBoundingClientRect()
      const x = t.left + t.width / 2,
        y = t.top + t.height / 2
      const station = el.getAttribute('data-chart-stop')
      const label = station
        ? el.ownerSVGElement.querySelector('[data-chart-label="' + CSS.escape(station) + '"]')
        : el.closest('[data-stop]')?.querySelector('.stop-label')
      if (label) {
        const b = label.getBoundingClientRect()
        const dx = Math.max(Math.abs(b.left - x), Math.abs(b.right - x))
        const dy = Math.max(Math.abs(b.top - y), Math.abs(b.bottom - y))
        if (Math.hypot(dx, dy) > h.width / 2 - 1) throw Error('Clipped station label: ' + label.textContent)
      }
      return {
        visible: el.contains(document.elementFromPoint(x, y)),
        lit: x >= h.left && x <= h.right && y >= h.top && y <= h.bottom,
        fits:
          note.left >= 0 && note.top >= 0 && note.right <= innerWidth + 1 && note.bottom <= innerHeight + 1,
        clear: note.left >= h.right || note.right <= h.left || note.top >= h.bottom || note.bottom <= h.top,
      }
    })
    assert.deepEqual(
      position,
      { visible: true, lit: true, fits: true, clear: true },
      action + ' on ' + part + ' ' + JSON.stringify(position),
    )
    if (action === 'roll') {
      assert.ok(
        (await q('.board .mini-overview').textContent()).includes(
          Object.keys(cityBoard('上海').stations).length + ' 站',
        ),
      )
      assert.equal(await q('.action .primary.big[data-coached]').count(), 1)
      await click('.new-btn')
      assert.equal(await q('.setup').count(), 0)
      assert.equal(await q('.academy').getAttribute('data-step'), 'roll')
    }
    if (action === 'scope') {
      assert.equal(await q('.station[data-sight=signal]').count(), 1)
      assert.equal(await q('.station[data-sight=signal]').getAttribute('data-stop'), '南京东路')
      assert.equal(await q('[data-stop="豫园"].station').getAttribute('data-sight'), 'clear')
    }
    if (action === 'scan') {
      assert.equal(await q('.scan-plot .tactical-chart').getAttribute('data-selected'), '南京东路')
      assert.match(await q('.scan-commit').innerText(), /6 → 3/)
    }
    if (action === 'receipt') assert.match(await q('.scan-receipt h1').innerText(), /1\s*个信号/)
    if (action === 'move' && part === 0) assert.match(await q('.leg-summary').innerText(), /南京东路/)
    if (action === 'route' && part === 0) {
      await click('.action-options button:first-child')
      assert.equal(await q('.dialog').count(), 0)
      assert.equal(await q('.academy').getAttribute('data-step'), 'route')
      if (phone) {
        const { width, height } = page.viewportSize()
        await page.setViewportSize({ width: height, height: width })
        await page.locator('#root[data-layout="rotated"]').waitFor()
        await click('[data-coached="route"]')
        await q('[data-coached="move"]').waitFor()
        await page.setViewportSize({ width, height })
        await page.locator('#root[data-layout="wide"]').waitFor()
        continue
      }
    }
    await click('[data-coached]')
    await q('.academy[data-step="' + action + '"][data-part="' + part + '"]').waitFor({ state: 'detached' })
  }
  assert.deepEqual(stages, [0, 1, 2, 3].slice(start))
  if (start === 0) {
    for (const required of [
      'seat',
      'equip',
      'deploy',
      'use',
      'cast',
      'route',
      'market',
      'scan',
      'receipt',
      'move',
    ])
      assert.ok(visited.includes(required), required)
    assert.equal(visited.includes('hand'), phone)
  }
  assert.deepEqual(await read(current), saved)
  assert.equal((await read()).stats.games, 0)
}

async function touchLessons() {
  const map = cityBoard('上海')
  const resume = packSession(fresh(map, map.settings, ['runner1'], 842))
  const ctx = await open({ phone: true, viewport: { width: 844, height: 390 }, init: [[current, resume]] })
  const { q, click, page, read } = ctx
  await click('[data-page=story]')
  await click('.begin-stage')
  await finishLessons(ctx, true)
  const before = await read()
  await click('[data-chapter="0"]')
  await click('[data-lesson="3"]')
  await click('.begin-stage')
  await finishLessons(ctx, true, 3)
  assert.deepEqual((await read()).heroes, before.heroes)
  assert.equal((await read(current)).runId, resume.runId)
  await click('[data-page=hall]')
  await click('.continue-trip')
  await q('.board').waitFor()
  assert.equal(await q('.coach-mask').count(), 0)
  await page.close()
  console.log('Verified touch guidance through rotation, one-time rewards and isolation from a parked game')
}

async function tutorial() {
  const { page, q, click, read } = await open()
  await click('[data-page=story]')
  assert.equal(await q('[data-chapter]').count(), 8)
  assert.equal(await q('.read-scene:enabled').count(), 1)
  await click('[data-chapter="1"]')
  await click('[data-stage="1-2"]')
  assert.match(await q('.lock-condition').innerText(), /1-1/)
  assert.equal(await q('.read-scene:enabled').count(), 0)
  await click('.begin-stage')
  assert.equal(await q('[data-lesson="0"]').getAttribute('aria-pressed'), 'true')
  await click('.begin-stage')
  await click('.blind-seat[data-seat="runner2"]')
  assert.equal(await q('.academy').getAttribute('data-step'), 'seat')
  await page.keyboard.press('Enter')
  await q('[data-coached="specialist"]').waitFor()
  await click('[aria-label="重新练习本节"]')
  await q('[data-coached="seat"]').waitFor()
  await click('[data-coached]')
  await page.keyboard.press('Escape')
  await q('.story-page').waitFor()
  assert.equal((await read()).story.lesson, 0)
  await click('[data-page=hall]')
  await page.getByRole('button', { name: '玩法指南' }).click()
  await click('.guide-learn button')
  await finishLessons({ page, q, click, read })
  const after = await read()
  assert.equal(after.story.lesson, tutorialParts)
  assert.equal(after.heroes.units.swift.copies, 1)
  assert.equal(after.heroes.tickets, 15)
  assert.equal(await read(current), null)
  await click('[data-chapter="1"]')
  await click('[data-stage="1-1"]')
  assert.match(await q('.chapter-art').innerText(), /三角突围/)
  assert.doesNotMatch(await q('.chapter-art').innerText(), /石家庄/)
  await click('.begin-stage')
  await click('.blind-lock .primary')
  await click('.blind-tools button:last-child')
  await click('.blind-lock .primary')
  await click('.story-hud')
  assert.match(await q('.dialog').innerText(), /主线 1-1/)
  await page.reload()
  await q('.story-hud').waitFor()
  assert.equal((await read(current)).stage, '1-1')
  assert.equal((await read()).heroes.units.swift.copies, 1)
  await page.close()
  console.log('Verified all four guided lessons, handoff to the first chapter and in-game objectives')
}

async function stageResult() {
  const t = stages[0],
    m = cityBoard(t.city)
  const fixture = fresh(m, m.settings, ['runner1'], 42)
  fixture.stage = t.id
  const { s } = fixture
  const [actor, mate] = s.players
  const [goal, used] = s.exits
  const stop = [...network(m).adjacent.get(goal)][0]
  s.round = 3
  actor.station = stop
  actor.visits = [s.meetings[0]]
  actor.stats.changes = 1
  mate.escaped = true
  mate.retiredAt = 2
  mate.station = used
  mate.visits = [s.meetings[1]]
  s.exits = s.exits.filter((n) => n !== used)
  fixture.history.origins = s.players.map((p) => p.station)
  const p = newProfile(Date.now())
  p.story.lesson = tutorialParts
  assert.equal(resumeSession(packSession(fixture))?.stage, t.id)
  const { page, q, click, read } = await open({
    init: [
      [key, p],
      [current, packSession(fixture)],
    ],
  })
  await click('.continue-trip')
  await click('.primary.big')
  await click('.action-options button:first-child')
  await q('.departure-list>button').filter({ hasText: goal }).first().click()
  await click('.primary.go')
  assert.match(await q('.reward-body').innerText(), /新增 3 星/)
  assert.equal(await q('[data-reward=hero] strong').innerText(), roles[t.reward].name)
  assert.equal(await q('[data-reward=hero] small').innerText(), '新特员入队')
  const freshStatement = (await read()).matches[0]
  for (const kind of ['tickets', 'chips', 'manuals'])
    assert.equal(await q('[data-reward=' + kind + '] b').innerText(), '+' + freshStatement.payouts[kind])
  await click('.reward-actions button')
  await q('.stage-recap').waitFor()
  assert.match(await q('.stage-recap').innerText(), /通关/)
  const record = await read()
  assert.equal(record.matches[0].challenge.earned, 7)
  assert.equal(record.story.flags[t.id], 7)
  assert.equal(record.heroes.units[t.reward].level, 1)
  assert.equal(record.heroes.tickets, 10 + record.matches[0].payouts.tickets)
  await page.reload()
  await q('.stage-recap').waitFor()
  assert.deepEqual(await read(), record)
  await click('.stage-recap .link-btn')
  assert.equal(await q('[data-stage="1-2"]').getAttribute('aria-pressed'), 'true')
  await click('[data-page=career]')
  await click('.log-strip')
  assert.match(await q('.record-stage').innerText(), /3 星/)
  assert.match(await q('.recap .resource-row').innerText(), /招募券/)
  await click('.dialog-head .icon-btn')
  await upgrade({ page, q, click, read })
  await page.close()
  console.log('Verified three stars, first clear, next stage and no repeat rewards after reload')
}
// Exercise actual touch events through the rotated frame and after resizing it.
async function landscape(short, long, full) {
  const { page, q, click, read } = await open({ phone: true, viewport: { width: short, height: long } })
  async function check(orientation) {
    await page.locator('#root[data-layout="' + orientation + '"]').waitFor()
    const rect = await page.locator('#phone-game').boundingBox()
    const size = page.viewportSize()
    assert.ok(Math.abs(rect.width - size.width) <= 1.1 && Math.abs(rect.height - size.height) <= 1.1)
    assert.equal(await q('body').evaluate(() => innerWidth > innerHeight), true)
  }
  await check('rotated')
  await click('[data-page=heroes]')
  await q('.hero-grid').waitFor()
  await page.setViewportSize({ width: long, height: short })
  await check('wide')
  await q('.hero-grid').waitFor()
  await click('[data-hero=swift]')
  await q('.hero-info').waitFor()
  await click('.dossier-tabs button:last-child')
  await click('.grade-goals button:nth-child(2)')
  await q('.chip-calendar').scrollIntoViewIfNeeded()
  assert.match(await q('.chip-calendar').innerText(), /今天/)
  await click('.dossier-tabs button:first-child')
  const area = await q('.hero-info').evaluate((el) => ({
    bottom:
      el.querySelector('.reach-model').getBoundingClientRect().bottom - el.getBoundingClientRect().bottom,
    overflow: el.scrollWidth - el.clientWidth,
  }))
  assert.ok(area.bottom <= 1 && area.overflow <= 1, JSON.stringify(area))
  await click('[data-page=story]')
  await click('[data-lesson="2"]')
  assert.match(await q('.operation-title').innerText(), /追查信号/)
  await click('[data-lesson="0"]')
  await click('.read-scene')
  await click('.advance-line')
  assert.match(await q('.transcript-line').innerText(), /飞影/)
  await click('.comm-actions button:first-child')
  await click('.begin-stage')
  for (const action of ['seat', 'specialist', 'equip', 'confirm', 'lock', 'deploy', 'assign', 'depart'])
    await click('[data-coached="' + action + '"]')
  await q('[data-coached="roll"]').waitFor()
  assert.ok(
    (await q('.board .mini-overview').textContent()).includes(
      Object.keys(cityBoard('上海').stations).length + ' 站',
    ),
  )
  await click('.leave-lesson')
  await click('[data-page=draw]')
  await click('[data-pool=hunter]')
  await click('.pull-one')
  await click('.arrival-footer .metal-btn')
  assert.equal((await read()).heroes.tickets, 9)
  await click('[data-page=hall]')
  await click('.launch-game')
  const displayed = await q('.city-options button').evaluateAll(
    (btns) =>
      btns.filter((b) => {
        const box = b.getBoundingClientRect(),
          view = b.closest('.setup').getBoundingClientRect()
        return box.y >= view.y && box.bottom <= view.bottom
      }).length,
  )
  assert.ok(displayed >= 4, 'Visible maps in phone layout')
  await click('.setup-foot .primary')
  await click('.blind-seat')
  assert.equal(await q('.ability-options button').count(), 5)
  assert.equal(await q('.ability-options button:enabled').count(), 1)
  await click('.dialog-foot .primary')
  await click('.blind-lock .primary')
  await click('.blind-tools button:last-child')
  await click('.blind-lock .primary')
  await q('.panel .primary.big').waitFor()
  const before = await read(current)
  assert.ok(before.runId)
  async function board() {
    const ok = await q('.workspace').evaluate((root) => {
      const box = (sel) => root.querySelector(sel).getBoundingClientRect()
      const map = box('.board'),
        panel = box('.panel'),
        bar = box('.quick-panel')
      return (
        map.width >= innerWidth * 0.6 &&
        map.height >= innerHeight * 0.8 &&
        Math.abs(map.right - panel.left) < 1 &&
        bar.bottom <= innerHeight + 1 &&
        document.documentElement.scrollHeight <= innerHeight + 1
      )
    })
    assert.ok(ok, 'Map, action and tools visible simultaneously')
  }
  await board()
  await click('.quick-panel button:nth-child(2)')
  await q('.panel .hand').waitFor()
  await click('.quick-panel button:nth-child(3)')
  await q('.near-report').waitFor()
  await click('.dialog-head .icon-btn')
  await click('.quick-panel button:first-child')
  await click('.primary.big')
  await q('.rolled-face').waitFor()
  const rolled = await read(current)
  assert.equal(rolled.s.phase, 'move')
  if (full) {
    await page.setViewportSize({ width: short, height: long })
    await check('rotated')
    await q('.rolled-face').waitFor()
    assert.equal((await read(current)).runId, before.runId)
    assert.equal(Number(await q('.rolled-face').innerText()), rolled.s.die)
    await board()
    await click('[aria-label="定位我的角色"]')
    await page.waitForTimeout(350)
    // Transform a known SVG center from CSS pixels inside the game to real
    // touchscreen coordinates. Tap the station instead of invoking a handler.
    const marker = await q('svg.map .station[aria-label*="可达"]').evaluateAll((stops) => {
      for (const el of stops) {
        const g = el.querySelector('g'),
          matrix = g.getScreenCTM()
        const { x, y } = new DOMPoint(0, 0).matrixTransform(matrix)
        const rect = el.closest('.board').getBoundingClientRect()
        if (
          x > rect.x + 28 &&
          x < rect.right - 65 &&
          y > rect.y + 50 &&
          y < rect.bottom - 49 &&
          document.elementFromPoint(x, y)?.closest('svg.map')
        ) {
          return { x, y, n: el.dataset.stop }
        }
      }
    })
    assert.ok(marker, 'Reachable station under the rotated playfield')
    const tap = await page.locator('#phone-game').evaluate((frame, p) => {
      const tr = new DOMMatrix(getComputedStyle(frame).transform)
      const { x, y } = new DOMPoint(p.x, p.y).matrixTransform(tr)
      return { x, y }
    }, marker)
    await page.touchscreen.tap(tap.x, tap.y)
    await q('.station-pop').waitFor()
    assert.ok((await q('.station-pop').innerText()).includes(marker.n), marker.n)
    await page.setViewportSize({ width: long, height: short })
    await check('wide')
    await board()
  }
  await click('.home-brand')
  await click('.continue-trip')
  await q('.rolled-face').waitFor()
  assert.equal((await read(current)).runId, before.runId)
  assert.equal(Number(await q('.rolled-face').innerText()), rolled.s.die)
  await page.close()
  console.log('Verified touch, portrait-to-landscape continuity and live HUD', short, long)
}

// Keep the cost review visible independently of the scrolling station list.
// A repeated tap at the original point must not spend the team's intel.
async function touchScan() {
  const map = cityBoard('上海')
  const game = fresh(map, map.settings, ['hunter1'], 2702)
  game.s.round = 2
  game.s.turn = game.s.settings.runners
  game.s.players[game.s.turn].station = '陆家嘴'
  game.s.intel.energy = 7
  const { page, q, click, read } = await open({
    phone: true,
    viewport: { width: 844, height: 390 },
    init: [[current, packSession(game)]],
  })
  await click('.continue-trip')
  await click('.primary.big')
  await click('.probe')
  const center = q('.range-picker select')
  await center.selectOption('人民广场')
  await q('.sweep-kinds button').last().tap()
  await q('.scan-controls > select').selectOption('2')
  assert.equal(await q('.listen-section li').count(), 7)
  const check = async () => {
    const locator = q('.scan-commit .primary')
    const visible = await locator.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      return r.bottom <= innerHeight && r.top >= 0 && el.contains(hit)
    })
    assert.ok(visible, 'Scan action is reachable without scrolling')
    return locator.boundingBox()
  }
  for (const [width, height] of [
    [844, 390],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    await page.locator('#root[data-layout=' + (width > height ? 'wide' : 'rotated') + ']').waitFor()
    const original = await check()
    await q('.scan-controls').evaluate((el) => {
      el.scrollTop = el.scrollHeight
    })
    assert.deepEqual(await check(), original)
    await click('.scan-commit .primary')
    await q('#scan-summary').waitFor()
    await check()
    assert.match(await q('#scan-summary').innerText(), /7 → 1/)
    await page.touchscreen.tap(original.x + original.width / 2, original.y + original.height / 2)
    assert.equal((await read(current)).s.intel.energy, 7)
    assert.equal(await q('.scan-receipt').count(), 0)
    await click('.scan-commit .secondary')
    await q('.scan-controls').evaluate((el) => {
      el.scrollTop = 0
    })
  }
  await page.close()
  console.log('Verified cost review, scrolling and repeated taps in both orientations')
}

try {
  await landscape(390, 844, true)
  await landscape(320, 568, false)
  await landscape(430, 932, false)
  await touchScan()
  await maps()
  await rosterNavigation(false)
  await rosterNavigation(true)
  await dossierControls()
  await dossier()
  await recruitment()
  await ticketScreen()
  await chapterBrowser(false)
  await chapterBrowser(true)
  await tutorial()
  await touchLessons()
  await stageResult()
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
