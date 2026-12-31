// Real UI, disposable browser contexts. Each battle uses a stationary position
// or a single final human action. No matches are simulated and no traces saved.
import assert from 'node:assert/strict'
import { zoneFor, zones } from '../src/maps/markers.ts'
import { fixedScene, fixtureRequest, snapshot } from './scene.mjs'
import { launchBrowser, previewUrl as url, pageReady, clickControl } from './browser.mjs'
import { boards, cityBoard } from '../src/maps/catalog.ts'
import { roles, ranks } from '../src/game/roles.ts'
import { reachFor, withinStops } from '../src/game/sight.ts'
import { network } from '../src/game/rail.ts'
import { fresh, packSession, storageKey, resumeSession } from '../src/ui/session.ts'
import { profileKey } from '../src/ui/hub/profileStore.ts'
import { newProfile } from '../src/ui/hub/progress.ts'
import { beijingMidnight } from '../src/ui/hub/calendar.ts'
import { transmissions } from '../src/ui/hub/transmissions.ts'
import {
  stages,
  tutorialParts,
  availableCrew,
  lessonRecruit,
  trainingPrize,
  stageCost,
  staminaAt,
  staminaCap,
} from '../src/ui/hub/campaign.ts'
import { startStage } from '../src/ui/hub/endgame.ts'
import { skillChoices } from '../src/game/abilities.ts'
import { lessonHeroes, baseUnit, tradeRoster, voucherPrice } from '../src/ui/hub/heroes.ts'
import { heroIds, starterHeroes } from '../src/ui/hub/heroes.ts'

const offline = url.startsWith('file:')
const browser = await launchBrowser()
const errors = []
const key = storageKey(profileKey),
  current = storageKey('current')
const defaults = { width: 1366, height: 768 }
async function open({ phone = false, viewport = defaults, init, scene, motion = false } = {}) {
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
      if (!fixtureRequest(r) && /^https?:/.test(r.url())) errors.push('External request')
    })
  if (init)
    await page.addInitScript((entries) => {
      if (localStorage.getItem(entries[0][0])) return
      for (const [key, value] of entries) localStorage.setItem(key, JSON.stringify(value))
    }, init)
  if (scene) await fixedScene(page, scene)
  else await page.goto(url)
  const surface = phone ? page.frameLocator('#phone-game') : page
  const q = (selector) => surface.locator(selector)
  const tap = clickControl(surface, phone)
  const click = async (selector) => {
    if (selector.startsWith('[data-page=') && selector !== '[data-page=hall]') {
      await q('.terminal').waitFor()
      if (!(await q('.page-hall').count())) {
        if (await q('[data-back][aria-label=返回列表]').isVisible())
          await tap('[data-back][aria-label=返回列表]')
        await tap('[data-page=hall]')
      }
    }
    await tap(selector)
  }
  const read = (name = key) => q('body').evaluate((_, id) => JSON.parse(localStorage.getItem(id)), name)
  await q(scene ? '.game' : '.terminal').waitFor()
  await pageReady(surface)
  return { page, q, click, read, shot: () => snapshot(surface) }
}
async function cityLife() {
  const { page, q, click } = await open({ motion: true })
  const canvas = q('.station-motion')
  await canvas.waitFor()
  const station = q('.station-setting[data-built]')
  const track = () =>
    station.evaluate((el) => {
      const sample = document.createElement('canvas')
      sample.width = 160
      sample.height = 90
      sample.getContext('2d').drawImage(el, el.width * 0.63, 0, el.width * 0.37, el.height, 0, 0, 160, 90)
      return sample.toDataURL()
    })
  const platform = await track()
  const glass = q('.station-glass')
  const barrier = await glass.evaluate((el) => {
    const traffic = el.previousElementSibling
    const c = el.getContext('2d')
    const alpha = (x) =>
      c.getImageData(Math.round((x * el.width) / 480), Math.round((179 * el.height) / 270), 1, 1).data[3]
    return {
      inFront: traffic.classList.contains('station-motion'),
      sameSize: traffic.width === el.width && traffic.height === el.height,
      post: alpha(17),
      pane: alpha(80),
    }
  })
  assert.ok(
    barrier.inFront && barrier.sameSize && barrier.post === 255 && barrier.pane > 0 && barrier.pane < 120,
    'The ferry passes behind opaque posts and tinted glass',
  )
  assert.equal(await q('.concourse .terminal-art').count(), 0)
  const view = q('.actor-switch + .hall-view')
  const settings = await q('.hall-settings').boundingBox()
  assert.equal(await view.textContent(), '')
  assert.ok(await view.locator('svg').isVisible())
  assert.ok(settings.x > defaults.width * 0.85 && settings.y < 90)
  assert.equal(await q('.pocket-tools button:not(.pocket-balance)').count(), 0)
  await click('[aria-label=隐藏大厅界面]')
  await click('[aria-label=仅看城市]')
  assert.equal(await q('.hub-cutout').isVisible(), false)
  // Compare two small samples, without writing or keeping a frame sequence.
  const moving = await canvas.evaluate(async (el) => {
    const sample = document.createElement('canvas')
    sample.width = 160
    sample.height = 90
    const ctx = sample.getContext('2d')
    const capture = () => {
      ctx.clearRect(0, 0, 160, 90)
      ctx.drawImage(el, 0, 0, 160, 90)
      return sample.toDataURL()
    }
    const first = capture()
    await new Promise((resolve) => setTimeout(resolve, 320))
    return first !== capture()
  })
  assert.ok(moving)
  await page.keyboard.press('Escape')
  assert.ok(await q('.hub-cutout').isVisible())
  await click('[aria-label=声音设置]')
  assert.equal(await q('.exit-match').count(), 0)
  await click('.city-toggle')
  await click('.dialog-head [aria-label=关闭]')
  assert.equal(await canvas.count(), 0)
  assert.equal(await track(), platform, 'Disabling traffic should leave the exact same station')
  await page.reload()
  await station.waitFor()
  assert.equal(await q('.concourse .terminal-art').count(), 0)
  assert.equal(await canvas.count(), 0)
  await click('[aria-label=声音设置]')
  await click('.city-toggle')
  await click('.dialog-head [aria-label=关闭]')
  await canvas.waitFor()
  await click('[data-page=bag]')
  assert.equal(await canvas.count(), 0)
  await page.close()
  console.log('Verified city motion, scenery view, pause preference and page cleanup')
}
async function dynamicOutfit(phone) {
  const [role, line, title] = phone ? ['nova', 'academy', '推演星轨'] : ['crane', 'lantern', '放飞纸鹤']
  const skin = 'skin-' + role
  const p = newProfile(Date.now())
  p.heroes.units[role] = baseUnit(role)
  p.heroes.tickets = 20
  const { page, q, click, read } = await open({
    phone,
    viewport: phone ? { width: 844, height: 390 } : defaults,
    init: [[key, p]],
  })
  await click('[data-page=shop]')
  await click('[data-line=' + line + ']')
  await click('.skin-rack [data-offer=' + skin + ']')
  await click('.purchase')
  await click('.confirm-swap .signal-btn')
  assert.match(await q('.reward-source').innerText(), /20 张零时车票/)
  await click('.reward-actions button')
  assert.equal((await read()).heroes.tickets, 0)
  await click('.bill-checkout button')
  await q('.outfit-art canvas.live-art').waitFor()
  await click('.outfit-tools button')
  await click('.outfit-tools .standby-access')
  await click('[data-page=hall]')
  const saved = (await read()).items
  assert.equal(saved.skins[role], skin)
  assert.equal(saved.lobbyLook, skin)
  await click('.hall-view')
  const projection = q('.hub-cutout canvas.live-art')
  await projection.waitFor()
  assert.equal(await q('.performance-replay').getAttribute('aria-label'), title)
  // Only count opaque silhouette changes around the elbow and sleeve.
  // A rotating prop, sparkles or a moving background alone cannot pass.
  const sleeve = () =>
    projection.evaluate((canvas) => {
      const sample = document.createElement('canvas')
      sample.width = 96
      sample.height = 144
      const ctx = sample.getContext('2d')
      ctx.drawImage(canvas, 0, 0, 96, 144)
      const left = canvas.dataset.performance === 'origami' ? 68 : 0
      const pixels = ctx.getImageData(left, 57, 28, 39).data
      return Array.from(
        pixels.filter((_, i) => i % 4 === 3),
        (alpha) => alpha > 210,
      )
    })
  await q('.hub-cutout canvas.live-art[data-painted]').waitFor()
  const rest = await sleeve()
  assert.ok(rest.some(Boolean), title)
  await click('.performance-replay')
  let changed = 0
  for (let i = 0; i < 12 && changed < 52; i++) {
    await page.waitForTimeout(180)
    changed = (await sleeve()).filter((opaque, j) => opaque !== rest[j]).length
  }
  assert.ok(changed >= 52, title + ' · sleeve did not move')
  await click('.city-alone')
  assert.equal(await projection.isVisible(), false)
  assert.equal(await q('.performance-replay').count(), 0)
  await click('.city-alone')
  await projection.waitFor()
  await click('.reveal-hud')
  assert.equal(await q('.performance-replay').count(), 0)
  await page.close()
  console.log('Verified purchase, equipment, lobby and replay for ' + skin)
}
async function shopAndCollection(phone) {
  const p = newProfile(Date.now())
  p.heroes.units.swift.copies = 1
  p.heroes.coins = 5400
  p.heroes.tickets = 16
  p.items.owned.push('tracker')
  p.record.tickets = ['shanghai-runner']
  Object.assign(p.stats, { games: 12, runner: 8, hunter: 4, stops: 192, skills: 42, wins: 5 })
  const { page, q, click, read } = await open({
    phone,
    viewport: phone ? { width: 844, height: 390 } : defaults,
    init: [[key, p]],
  })
  const shelf = async (id, count) => {
    if (id === 'scene' || id === 'die') {
      assert.equal(await q('.store-tabs button').count(), 4)
      if (!(await q('.appearance-tabs').count())) {
        await click('.store-tabs [data-section=appearance]')
        assert.equal(await q('.appearance-tabs [aria-pressed=true]').getAttribute('data-section'), 'scene')
      }
      await click('.appearance-tabs [data-section=' + id + ']')
    } else await click('.store-tabs [data-section=' + id + ']')
    assert.equal(await q('.market-grid [data-offer]').count(), count)
  }
  const artwork = new Map()
  const checkItems = async (cards, key) => {
    const icons = await cards.evaluateAll(
      (elements, key) =>
        Promise.all(
          elements.map(async (card) => {
            const id = card.dataset[key]
            const img = card.querySelector('img.item-art')
            if (img?.dataset.item !== id) throw Error('Wrong illustration for ' + id)
            await img.decode()
            if (!img.width || !img.height) throw Error('Empty illustration for ' + id)
            return [id, img.currentSrc]
          }),
        ),
      key,
    )
    assert.ok(icons.length, 'Missing material cards in ' + key)
    for (const [id, src] of icons) {
      if (artwork.has(id)) assert.equal(src, artwork.get(id), id + ' should match across screens')
      artwork.set(id, src)
    }
  }
  await click('[data-page=shop]')
  await shelf('star', 18)
  assert.equal(await q('.skin-rack button').last().getAttribute('data-offer'), 'tracker')
  await click('.skin-lines [aria-label=下一组皮肤]')
  assert.ok(await q('.skin-rack').evaluate((el) => el.scrollLeft > 0))
  for (const [line, skin, scene] of [
    ['lantern', 'skin-crane', 'origami'],
    ['academy', 'skin-nova', 'orrery'],
  ]) {
    await click('[data-line=' + line + ']')
    assert.equal(await q('.skin-rack [data-series=' + line + ']').count(), 6)
    await click('[data-offer=' + skin + ']')
    await q('.fit-stage canvas.live-art[data-performance=' + scene + ']').waitFor()
    await click('.fit-play')
    await click('.fit-toggle')
    assert.equal(await q('.fit-stage canvas.live-art').count(), 0)
    await click('.fit-back')
  }
  await click('[data-line=classic]')
  const checkOwned = async (ids) => {
    const owned = await q('.skin-rack button').evaluateAll((buttons) =>
      buttons.map((button) => {
        if (button.dataset.owned !== 'true') return null
        const price = button.querySelector('.rack-price')
        return price.textContent === '已拥有' &&
          price.scrollWidth <= price.clientWidth &&
          getComputedStyle(button).filter.includes('grayscale(1)')
          ? button.dataset.offer
          : 'invalid owned card'
      }),
    )
    assert.deepEqual(owned, [...Array(6 - ids.length).fill(null), ...ids])
  }
  await checkOwned(['tracker'])
  assert.equal(
    await q('.rack-art')
      .allTextContents()
      .then((labels) => labels.join('')),
    '',
  )
  const rack = await q('.skin-rack button').evaluateAll((all) =>
    all.map((el) => {
      const r = el.getBoundingClientRect()
      return [r.top, r.width, r.height, r.right, innerWidth]
    }),
  )
  assert.equal(new Set(rack.map((r) => r[0])).size, 1)
  assert.ok(rack.every(([, w, h, right, width]) => h > w && right <= width))
  await click('[data-offer=sunrise]')
  await click('.fit-toggle')
  assert.equal(await q('.fit-stage [data-look]').getAttribute('data-look'), 'swift')
  await click('.fit-toggle')
  assert.equal(await q('.fit-stage [data-look]').getAttribute('data-look'), 'sunrise')
  await click('.purchase')
  await click('.confirm-swap .signal-btn')
  assert.match(await q('.reward-source').innerText(), /16 张零时车票/)
  await click('.reward-actions button')
  assert.equal((await read()).heroes.tickets, 0)
  assert.equal((await read()).heroes.coins, 5400)
  assert.equal(await q('.bill-checkout .purchase').count(), 0)
  assert.equal(await q('.fit-stage [data-look]').getAttribute('data-look'), 'sunrise')
  assert.equal(await q('.bill-checkout span').first().textContent(), '已拥有')
  await click('.fit-back')
  await checkOwned(['tracker', 'sunrise'])
  await click('[data-offer=tracker]')
  assert.equal(await q('.fit-stage [data-look]').getAttribute('data-look'), 'tracker')
  assert.equal(await q('.bill-checkout .purchase').count(), 0)
  await shelf('materials', 22)
  await checkItems(q('.market-grid [data-offer]'), 'offer')
  assert.equal(new Set(artwork.values()).size, 22)
  await click('[data-offer=manuals]')
  await click('.order-pack')
  const add = '[aria-label=增加一份]'
  await click(add)
  await click(add)
  assert.ok(await q(add).isDisabled())
  await click('.order-review .signal-btn')
  assert.match(await q('.reward-source').innerText(), /600 枚行程币/)
  await click('.reward-actions button')
  assert.equal((await read()).heroes.manuals, p.heroes.manuals + 9)
  assert.ok(await q('.order-pack').isDisabled())
  await shelf('scene', 12)
  await click('[data-offer=petal]')
  await q('[data-preview=petal] .station-setting[data-weather=mist]').waitFor()
  assert.equal(await q('.sky-frame [data-time=auto]').getAttribute('aria-pressed'), 'true')
  const livePeriod = await q('.sky-frame .station-setting').getAttribute('data-period')
  const previewPeriod = livePeriod === 'night' ? 'day' : 'night'
  await click('.sky-frame [data-time=' + previewPeriod + ']')
  await q('.sky-frame .station-setting[data-period=' + previewPeriod + ']').waitFor()
  await q('.sky-samples canvas[data-period=' + previewPeriod + ']').nth(11).waitFor()
  assert.ok(
    await q('.sky-samples canvas').evaluateAll((list) => {
      const active = document.querySelector('.sky-frame .station-setting').dataset
      return list.every((el) => el.dataset.built === active.city && el.dataset.period === active.period)
    }),
  )
  await click('.sky-comparison button:first-child')
  await q(
    '[data-preview=concourse] .station-setting[data-weather=clear][data-period=' + previewPeriod + ']',
  ).waitFor()
  assert.equal((await read()).items.equipped.scene, 'concourse')
  assert.equal((await read()).heroes.coins, 4800)
  await click('[data-offer=tide]')
  await q('.sky-frame .station-setting[data-weather=rain][data-period=' + previewPeriod + ']').waitFor()
  await q('.sky-timeline input').fill('1110')
  await q('.sky-frame .station-setting[data-minute="1110"]').waitFor()
  await click('.sky-frame [data-time=auto]')
  await q('.sky-frame .station-setting[data-period=' + livePeriod + ']').waitFor()
  await click('.purchase')
  await click('.confirm-swap .signal-btn')
  await q('[data-reward=item]').waitFor()
  await click('.reward-actions button')
  await click('.bill-checkout .signal-btn')
  assert.equal((await read()).items.equipped.scene, 'tide')
  assert.equal((await read()).heroes.coins, 2400)
  assert.equal(await q('.store-tabs [data-section=frame]').count(), 0)
  await shelf('die', 4)
  await click('[data-offer=lagoon]')
  const cube = await q('.bill-art .display-die').boundingBox()
  const small = await q('[data-offer=lagoon] .display-die').boundingBox()
  assert.ok(small.width > 18 && cube.width > small.width * 2)
  await click('.purchase')
  await click('.confirm-swap .signal-btn')
  await click('.reward-actions button')
  await click('.bill-checkout .signal-btn')
  assert.equal((await read()).items.equipped.die, 'lagoon')
  await page.reload()
  await q('.hall-id').waitFor()
  await click('[data-page=bag]')
  await checkItems(q('[data-stock=manuals]'), 'stock')
  await click('.open-recipes')
  for (const tier of [1, 2, 3, 4]) {
    await click('[data-tier-tab="' + tier + '"]')
    await checkItems(q('[data-recipe]'), 'recipe')
  }
  assert.equal(new Set(artwork.values()).size, 42)
  await click('.recipe-page [data-back]')
  await click('[data-stock=copy-swift]')
  await click('.open-dispatch')
  assert.equal(await q('[data-dispatch]').count(), 7)
  assert.ok(await q('.dispatch-confirm').isDisabled())
  await click('[data-dispatch=speed-2]')
  await click('.dispatch-confirm')
  assert.match(await q('.reward-source').innerText(), /飞影同名卡/)
  await click('.reward-actions button')
  const after = (await read()).heroes
  assert.equal(after.stock['speed-2'], 1)
  assert.equal(after.units.swift.copies, 0)
  assert.equal(await q('[data-stock=copy-swift]').count(), 0)
  assert.equal(
    await q('[data-stock^=item-],[data-stock^=ticket-],[data-stock=coins],[data-stock=tickets]').count(),
    0,
  )
  await click('.inventory-page .hub-heading button:last-child')
  assert.ok(await q('.order-pack').isDisabled())
  await click('.store-page [data-back]')
  await q('.inventory-page').waitFor()
  await click('[data-page=story]')
  await q('.story-page').waitFor()
  assert.equal(await q('.repeat-drops, .auto-stage').count(), 0)
  await click('[data-page=career]')
  await q('.career-data .switch-track button').nth(2).click()
  await q('.career-analysis .career-split').waitFor()
  await q('.career-analysis .career-bars').first().waitFor()
  await q('.career-period button').last().click()
  await click('.profile-edit')
  await click('.standby-filters [data-side=hunter]')
  await click('[data-standby=hound]')
  await click('[data-standby-look=tracker]')
  await q('.hub-cutout[data-look=tracker]').waitFor()
  assert.equal((await read()).items.showcase, p.items.showcase)
  await click('.standby-actions .signal-btn')
  await q('.career-analysis').waitFor()
  assert.equal(await q('.career-period button').last().getAttribute('aria-pressed'), 'true')
  assert.equal((await read()).items.lobbyLook, 'tracker')
  assert.equal((await read()).items.avatarLook, p.items.avatarLook)
  await click('.profile-edit')
  await click('.standby-back')
  await click('.book-link')
  await q('.book-switch button').last().click()
  assert.equal(await q('.ticket-album [data-ticket]').count(), 42)
  await click('[data-ticket=shanghai-runner]')
  await page.reload()
  await q('.page-hall .station-setting[data-weather=rain]').waitFor()
  await click('.hall-id')
  await click('.collection-key')
  await q('.fitting canvas[data-weather=rain]').waitFor()
  await click('.wardrobe .switch-track button:nth-child(2)')
  await click('[data-id=jade]')
  assert.equal(await q('.purchase').count(), 0)
  await click('.buy-item .signal-btn')
  await q('.quest[data-quest=road-job][data-target]').waitFor()
  await click('[data-quest=road-job] .signal-btn')
  assert.match(await q('[data-reward=item]').innerText(), /青柠汽水/)
  await click('.reward-actions button')
  assert.equal((await read()).items.owned.filter((id) => id === 'jade').length, 1)
  await click('[data-page=career]')
  await click('.collection-key')
  await click('.wardrobe .switch-track button:nth-child(3)')
  await click('[data-id=afterglow]')
  assert.equal(await q('.purchase').count(), 0)
  await click('.buy-item .signal-btn')
  await q('.quest[data-quest=road-academy][data-target] .metal-btn').waitFor()
  await page.close()
  console.log(
    'Verified purchases, restock persistence, collection and live lobby preview on ' +
      (phone ? 'touch' : 'desktop'),
  )
}
async function checkTradeShelf(q) {
  const layout = await q('.trade-grid').evaluate(async (grid) => {
    const cards = Array.from(grid.querySelectorAll('[data-redeem]'))
    await Promise.all(cards.map((b) => b.querySelector('.trade-art img').decode()))
    const frame = grid.getBoundingClientRect()
    return {
      fits: grid.scrollHeight <= grid.clientHeight && grid.scrollWidth <= grid.clientWidth,
      visible: cards.every((b) => {
        const art = b.querySelector('.trade-art')
        const card = b.getBoundingClientRect()
        const cost = b.querySelector('.trade-cost').getBoundingClientRect()
        return (
          art.querySelector('[data-look]').dataset.look === b.dataset.redeem &&
          art.clientHeight > 60 &&
          b.clientHeight > 90 &&
          card.left >= frame.left - 1 &&
          card.right <= frame.right + 1 &&
          cost.bottom <= card.bottom + 1 &&
          card.bottom <= frame.bottom + 1
        )
      }),
    }
  })
  assert.deepEqual(layout, { fits: true, visible: true })
}
async function dailyTrade(phone) {
  const p = newProfile(Date.now())
  const today = tradeRoster(p.day.key)
  const owned = today.find((id) => roles[id].rank === 'SR')
  const reserve = tradeRoster(p.day.key + 1).find((id) => roles[id].rank === 'SR')
  p.heroes.units[owned] = baseUnit(owned)
  p.heroes.units[reserve] = { ...baseUnit(reserve), copies: 7 }
  p.heroes.units.swift.copies = 4
  p.heroes.vouchers = 8
  const { page, q, click, read } = await open({
    phone,
    viewport: phone ? { width: 568, height: 320 } : defaults,
    init: [[key, p]],
  })
  await click('[data-page=bag]')
  await click('[data-stock=copy-swift]')
  await click('.copy-actions button:first-child')
  await click('[data-activate-bond=chart]')
  await click('[data-confirm-bond=chart]')
  await q('[data-reward=bond]').waitFor()
  await click('.reward-actions button')
  assert.equal(await q('[data-bond=chart]').getAttribute('data-active'), 'true')
  assert.equal(await q('[data-activate-bond=chart]').count(), 0)
  await click('[data-page=bag]')
  await click('[data-stock=copy-swift]')
  await click('.copy-actions button:nth-child(2)')
  await q('[data-convert=swift][data-priority]').waitFor()
  const ids = () => q('[data-redeem]').evaluateAll((buttons) => buttons.map((b) => b.dataset.redeem).sort())
  assert.deepEqual(await ids(), today.slice().sort())
  await checkTradeShelf(q)
  assert.equal(await q('[data-redeem=' + owned + '] .trade-owned').innerText(), '已拥有')
  assert.ok(today.filter((id) => roles[id].rank === 'B').length >= 4)
  const id = today.find((n) => roles[n].rank === 'B')
  await click('[data-redeem=' + id + ']')
  assert.ok(await q('[data-trade-confirm=redeemHero]').isDisabled())
  await click('.trade-actions .metal-btn')
  await click('[data-convert=swift]')
  await click('[aria-label=增加一张]')
  await click('[data-trade-confirm=convertCopies]')
  assert.equal(await q('[data-reward=vouchers] b').innerText(), '+4')
  await click('.reward-actions button')
  assert.equal(await q('[data-vouchers]').innerText(), '12')
  await click('[data-redeem=' + id + ']')
  await click('[data-trade-confirm=redeemHero]')
  assert.equal(await q('[data-reward=hero] strong').innerText(), roles[id].name)
  await click('.reward-actions button')
  assert.equal((await read()).heroes.vouchers, 12 - voucherPrice.B)
  assert.ok(await q('[data-redeem=' + id + ']').isDisabled())
  await click('[data-convert=' + reserve + ']')
  await click('[aria-label=全部换券]')
  await click('[data-trade-confirm=convertCopies]')
  await click('.reward-actions button')
  await click('[data-redeem=' + owned + ']')
  assert.match(await q('.trade-review p').innerText(), /同名卡/)
  await click('[data-trade-confirm=redeemHero]')
  assert.equal(await q('[data-reward=hero] strong').innerText(), roles[owned].name + '同名卡')
  await click('.reward-actions button')
  const h = (await read()).heroes
  assert.equal(h.vouchers, 12 - voucherPrice.B + 700 - voucherPrice.SR)
  assert.equal(h.units[owned].copies, 1)
  assert.ok(await q('[data-redeem=' + owned + ']').isDisabled())
  assert.deepEqual(h.units[id], baseUnit(id))
  assert.deepEqual(h.units.swift.bonds, ['chart'])
  assert.equal(h.units.swift.copies, 1)
  assert.deepEqual(await ids(), today.slice().sort())
  await page.reload()
  await q('.page-hall').waitFor()
  assert.deepEqual((await read()).heroes, h)
  if (!phone) {
    await click('[data-page=shop]')
    for (const selector of ['.skin-rack', '.fit-strip']) {
      const rail = q(selector)
      await rail.hover()
      assert.equal(await rail.evaluate((el) => getComputedStyle(el).scrollbarWidth), 'none')
      // A fine wheel step used to snap straight back to the first card.
      await page.mouse.wheel(0, 36)
      await page.waitForFunction((s) => document.querySelector(s).scrollLeft > 0, selector, { timeout: 2000 })
      await page.mouse.wheel(0, -36)
      await page.waitForFunction((s) => document.querySelector(s).scrollLeft === 0, selector, {
        timeout: 2000,
      })
      if (selector === '.skin-rack') await click('.skin-rack [data-offer]')
    }
    await click('.fit-back')
    await click('[data-section=trade]')
    assert.ok(await q('[data-redeem=' + owned + ']').isDisabled())
    const affordable = today.find((n) => roles[n].rank === 'B' && n !== id)
    await click('[data-redeem=' + affordable + ']')
    assert.ok(await q('[data-trade-confirm=redeemHero]').isEnabled())
    const next = beijingMidnight(p.day.key + 1) + 1000
    if (offline) await page.clock.setFixedTime(next)
    else await page.route('**/api/time', (route) => route.fulfill({ json: { now: next } }))
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await q('[data-trade-confirm=redeemHero]:disabled').waitFor()
    assert.match(await q('.trade-tally').innerText(), /名单已更新/)
    await click('.trade-actions .metal-btn')
    assert.deepEqual(
      await ids(),
      tradeRoster(p.day.key + 1)
        .slice()
        .sort(),
    )
    await checkTradeShelf(q)
    await q('[data-trade-filter=side]').selectOption('hunter')
    assert.equal((await ids()).length, 5)
    await checkTradeShelf(q)
    assert.equal((await read()).heroes.vouchers, h.vouchers)
  }
  await page.close()
  console.log('Verified bond activation, voucher trading and daily offers on', phone ? 'touch' : 'desktop')
}
async function maps() {
  const { page, q, click } = await open()
  const seen = new Set()
  assert.equal(await q('.station-motion').count(), 0)
  await click('.map-setting')
  const zoneState = async () => [
    await q('.map-drawer').getAttribute('data-zoom'),
    await q('.zone-label[aria-pressed=true]').getAttribute('data-zone'),
    await q('.zone-brief h2').innerText(),
    await q('.zone-brief img').getAttribute('src'),
  ]
  const initial = await zoneState()
  for (const z of zones) {
    const label = q('[data-zone="' + z.id + '"]')
    await label.hover()
    await label.focus()
    assert.deepEqual(await zoneState(), initial)
  }
  await click('[data-zone="' + zoneFor(boards.at(-1).id).id + '"]')
  await click('[data-map="' + boards.at(-1).id + '"]')
  await page.keyboard.press('Escape')
  assert.equal(await q('.city-network').count(), 0)
  assert.equal(await q('.map-drawer').count(), 1)
  await page.keyboard.press('Escape')
  assert.equal(await q('.map-drawer').count(), 0)
  assert.equal(await q('.station-setting').getAttribute('data-city'), boards[0].id)
  for (const { board: m } of boards) {
    await click('.map-setting')
    assert.equal(await q('.zone-label[data-zone]').count(), zones.length)
    assert.equal(await q('[data-map]').count(), 0)
    const zone = zoneFor(m.id)
    await click('[data-zone="' + zone.id + '"]')
    const region = await q('.geo-chart').elementHandle()
    assert.equal(await q('.map-label').count(), zone.maps.length)
    assert.equal(await q('.city-dot').count(), zone.maps.length)
    await click('[data-map="' + m.id + '"]')
    assert.ok(
      await region.evaluate((node) => node.isConnected && node === document.querySelector('.geo-chart')),
    )
    await region.dispose()
    assert.match(await q('.city-network header').innerText(), new RegExp(m.title))
    assert.doesNotMatch(await q('.city-network header').innerText(), new RegExp(m.name))
    assert.equal(await q('.map-info .region-tags span').count(), 3)
    assert.equal(await q('.rail-lens [data-landmark]').count(), 1)
    assert.equal(await q('.rail-lens [data-track]').count(), m.lines.length)
    assert.equal(await q('.line-legend [data-line]').count(), m.lines.length)
    assert.equal(
      await q('[data-track] circle').count(),
      m.lines.reduce((s, l) => s + l.stops.length, 0),
    )
    await click('.city-network .drop-toggle')
    assert.equal(await q('.map-drops [data-drop]').count(), 10)
    await click('[data-drop-tier="3"]')
    assert.equal(await q('.map-drops [data-drop$="-3"]').count(), 10)
    await click('.city-network .drop-toggle')
    await click('.line-legend [data-line]')
    assert.equal(await q('.line-legend [aria-pressed=true]').count(), 1)
    assert.ok((await q('.line-journey').innerText()).includes(m.lines[0].stops[0]))
    await click('[aria-label=放大线路]')
    assert.equal(await q('.rail-lens').getAttribute('data-magnified'), 'true')
    await click('[aria-label=线路全景]')
    assert.equal(await q('.rail-lens').getAttribute('data-magnified'), 'false')
    await click('.map-confirm')
    await q('.station-setting[data-built="' + m.id + '"]').waitFor()
    assert.equal(await q('.concourse .terminal-art').count(), 0)
    assert.equal(await q('.station-setting').getAttribute('data-shore'), m.id)
    const artwork = await q('.station-setting').evaluate((scene) => {
      const chip = document.createElement('canvas')
      chip.width = 96
      chip.height = 48
      const ctx = chip.getContext('2d')
      // Sample just the waterfront. The station number and signage are outside this crop.
      ctx.drawImage(scene, 0, 0, scene.width * 0.58, scene.height * 0.56, 0, 0, 96, 48)
      return chip.toDataURL()
    })
    assert.ok(!seen.has(artwork), m.id)
    seen.add(artwork)
    assert.ok((await q('.embark').innerText()).includes(m.title))
    assert.ok(!(await q('.embark').innerText()).includes(m.name))
  }
  await page.reload()
  assert.equal(await q('.station-setting').getAttribute('data-city'), boards.at(-1).id)
  await page.close()
  for (const [width, height] of [
    [844, 390],
    [568, 320],
    [390, 844],
    [1024, 768],
  ]) {
    const opts = await open({ phone: Math.min(width, height) <= 600, viewport: { width, height } })
    await opts.click('.map-setting')
    const clashes = await opts.q('.geo-chart').evaluate((chart) => {
      const pins = [...chart.querySelectorAll('button')]
      return pins.flatMap((p, i) => {
        const b = p.getBoundingClientRect(),
          rect = (p) => p.getBoundingClientRect()
        const hit = p.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
        if (!hit || b.left < 0 || b.top < 0 || b.bottom > innerHeight || b.right > innerWidth)
          return ['miss: ' + p.textContent]
        return pins
          .slice(i + 1)
          .filter((n) => {
            const c = rect(n)
            return (
              Math.min(b.bottom, c.bottom) > Math.max(b.top, c.top) + 1 &&
              Math.min(b.right, c.right) > Math.max(b.left, c.left) + 1
            )
          })
          .map((n) => p.textContent + ' overlaps ' + n.textContent)
      })
    })
    assert.deepEqual(clashes, [], width + 'x' + height + ': ' + clashes.join(', '))
    for (const { board: m } of width === 844 ? boards : [boards[0], boards[7], boards.at(-1)]) {
      await opts.click('[data-zone="' + zoneFor(m.id).id + '"]')
      await opts.click('[data-map="' + m.id + '"]')
      assert.equal(await opts.q('.map-info h2').textContent(), m.title)
      assert.ok(
        await opts.q('.map-brief').evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
        m.title + ' ' + width,
      )
      await opts.click('.atlas-back')
    }
    await opts.click('[data-zone="' + zoneFor(boards.at(-1).id).id + '"]')
    await opts.click('[data-map="' + boards.at(-1).id + '"]')
    await opts.click('.map-confirm')
    assert.equal(await opts.q('.station-setting').getAttribute('data-city'), boards.at(-1).id)
    await opts.page.close()
  }
  console.log(
    'Verified atlas locations, route geometry, zoom, touch targets, all 21 backgrounds and map selection',
  )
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

async function rosterOrder(phone) {
  const p = newProfile(Date.now())
  const units = p.heroes.units
  for (const side of ['runner', 'hunter']) {
    const ids = heroIds.filter((id) => roles[id].side === side)
    for (const [id, level, copies] of [
      [ids[0], 3, 0],
      [ids[8], 1, 2],
      [ids.at(-1), 2, 1],
    ]) {
      units[id] = { ...baseUnit(id), level, copies }
    }
  }
  const { page, q, click } = await open({
    phone,
    viewport: phone ? { width: 844, height: 390 } : defaults,
    init: [[key, p]],
  })
  await click('[data-page=heroes]')
  const sorting = q('[aria-label=特员排序]')
  const criteria = {
    rank: (id) => ranks.indexOf(roles[id].rank),
    code: (id) => -heroIds.indexOf(id),
    level: (id) => units[id]?.level ?? 0,
    copies: (id) => units[id]?.copies ?? 0,
  }
  assert.equal(await sorting.inputValue(), 'rank')
  assert.deepEqual(
    await sorting.locator('option').evaluateAll((options) => options.map((o) => o.value)),
    Object.keys(criteria),
  )
  const displayed = () => q('.file-card').evaluateAll((nodes) => nodes.map((el) => el.dataset.hero))
  for (const side of ['runner', 'hunter']) {
    await click('[data-faction=' + side + ']')
    const members = heroIds.filter((id) => roles[id].side === side)
    for (const [mode, score] of Object.entries(criteria)) {
      await sorting.selectOption(mode)
      const ordered = members.slice().sort((a, b) => score(b) - score(a))
      const owned = ordered.filter((id) => units[id])
      const locked = ordered.filter((id) => !units[id])
      assert.deepEqual(await displayed(), [...owned, ...locked], side + ' ' + mode)
      await click('.own-switch button:nth-child(2)')
      assert.deepEqual(await displayed(), owned)
      await click('.own-switch button:nth-child(3)')
      assert.deepEqual(await displayed(), locked)
      await click('.own-switch button:first-child')
      assert.deepEqual(await displayed(), [...owned, ...locked])
    }
  }
  await page.close()
  console.log(
    'Verified both factions always put acquired operatives first across all four sorts on ' +
      (phone ? 'touch' : 'desktop'),
  )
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
  const ownSide = heroIds.filter((id) => roles[id].side === 'runner')
  const otherSide = heroIds.filter((id) => roles[id].side === 'hunter')
  assert.equal(await cards.count(), ownSide.length)
  assert.equal(await q('.file-card.undiscovered').count(), ownSide.length - 1)
  assert.equal(await q('.faction-tabs button svg').count(), 2)
  assert.ok(
    await q('.file-card.undiscovered')
      .first()
      .evaluate(
        (el) =>
          getComputedStyle(el).filter.includes('grayscale') ||
          getComputedStyle(el.querySelector('.face')).filter.includes('grayscale'),
      ),
  )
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
  assert.equal(layout.cols, Math.ceil(ownSide.length / 2))
  assert.ok(!layout.outside && !layout.half && layout.width > page.viewportSize().width * 0.84)
  const ids = await cards.evaluateAll((nodes) => nodes.map((b) => b.dataset.hero))
  assert.deepEqual(new Set(ids), new Set(ownSide))
  assert.ok(ids.slice(0, 1).every((id) => starterHeroes.includes(id)))
  await click('[aria-label=下一组特员]')
  assert.ok((await left()) > 0)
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
  assert.equal(await q('.barracks [data-back]').count(), 1)
  assert.equal(await q('.hub-heading [data-back]').innerText(), '返回列表')
  assert.equal(await q('.barracks [data-page=hall]').count(), 0)
  assert.equal(await q('.hero-id-banner button').filter({ hasText: '列表' }).count(), 0)
  if (phone) await click('[data-back][aria-label=返回列表]')
  else {
    await page.keyboard.press('Escape')
    await pageReady(page)
  }
  await shelf.waitFor()
  assert.equal(await q('.hero-reader').count(), 0)
  assert.equal(await q('.hub-heading [data-back]').getAttribute('aria-label'), '返回大厅')
  assert.equal(await focused(), ids.at(-1))
  assert.ok((await left()) > 0)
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
    assert.ok(from > 150)
    await page.mouse.wheel(0, 180)
    await page.waitForFunction((old) => document.querySelector('.hero-shelf-scroll').scrollLeft > old, from)
    assert.ok((await left()) > from)
  }
  await q('[aria-label=特员排序]').selectOption('code')
  assert.equal(await left(), 0)
  assert.deepEqual(await cards.evaluateAll((nodes) => nodes.map((b) => b.dataset.hero)), ownSide)
  await click('[data-faction=hunter]')
  assert.deepEqual(await cards.evaluateAll((nodes) => nodes.map((b) => b.dataset.hero)), otherSide)
  await q('[aria-label=特员排序]').selectOption('rank')
  assert.equal(await cards.first().getAttribute('data-hero'), 'hound')
  assert.equal(roles[await cards.nth(1).getAttribute('data-hero')].rank, 'SR')
  assert.equal(await cards.count(), heroIds.filter((id) => roles[id].side === 'hunter').length)
  await q('[aria-label=搜索特员或技能]').fill('只查不存在的人')
  await click('.roster-shelf .empty-log button')
  assert.equal(await cards.count(), otherSide.length)
  await click('[data-faction=runner]')
  await q('[aria-label=搜索特员或技能]').fill('滑轮')
  await click('[data-hero=skater]')
  await q('.portrait-inspect').waitFor()
  await click('[data-back][aria-label=返回列表]')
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
  await click('[data-back][aria-label=返回大厅]')
  await q('.page-hall').waitFor()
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
    await click('[data-faction=' + roles[id].side + ']')
    await click('[data-hero=' + id + ']')
    for (const [width, height] of [
      [800, 450],
      [1024, 768],
      [1280, 720],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height })
      const targets = q(
        '.hero-id-banner .portrait-inspect span, .hero-id-banner .figure-actions button, [data-back][aria-label=返回列表]',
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
    await click('[data-back][aria-label=返回列表]')
  }
  await page.close()
  console.log('Verified portrait and outfit button hit areas at desktop window sizes')
}

async function dossier() {
  const profile = newProfile(Date.now())
  profile.usage.swift = { games: 12, wins: 7, draws: 1, stops: 184 }
  const { q, page, click, read } = await open({ init: [[key, profile]] })
  await click('[data-page=heroes]')
  assert.equal(await q('.hero-reader').count(), 0)
  await q('[aria-label=特员排序]').selectOption('code')
  await click('[data-hero=swift]')
  assert.doesNotMatch(await q('.hero-reader').innerText(), /出勤 12 局|胜利 7 局|累计 184 站/)
  assert.deepEqual((await read()).usage.swift, profile.usage.swift)
  for (const id of heroIds) {
    if (id === 'hound') {
      await click('[data-back][aria-label=返回列表]')
      await click('[data-faction=hunter]')
      await click('[data-hero=hound]')
    }
    const owner = q('.hero-reader')
    assert.equal(await owner.getAttribute('data-reader'), id)
    await q('.hero-id-banner .costume-art > img:not(.previous-art)').evaluate((i) => i.decode())
    assert.equal(await q('.hero-id-banner .costume-art').getAttribute('data-look'), id)
    assert.equal(
      await q('.hero-id-copy .insignia.' + (roles[id].side === 'runner' ? 'flight' : 'pursuit')).count(),
      1,
    )
    assert.equal(await q('.skill-track button').count(), skillChoices(id).length)
    assert.equal(await q('.showcase canvas').count(), 1)
    assert.equal(await q('[aria-label=视野演示站]').count(), 0)
    assert.ok((await q('.base-sight').innerText()).includes('视野 ' + reachFor(id).sight))
    await click('[aria-label=下一位特员]')
  }
  await click('[data-back][aria-label=返回列表]')
  await click('[data-faction=runner]')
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
  await click('[data-back][aria-label=返回列表]')
  await click('[data-faction=hunter]')
  await click('[data-hero=radar]')
  assert.equal(await q('.dossier-tabs button').count(), 3)
  await click('.dossier-tabs button:nth-child(2)')
  assert.equal(await q('.bond-options button').count(), 5)
  await click('.bond-options button:last-child')
  assert.equal(await q('.bond-partners button').count(), 4)
  await click('.bond-partners button:first-child')
  assert.equal(await q('.hero-reader').getAttribute('data-reader'), 'infra')
  await click('.dossier-tabs button:last-child')
  assert.deepEqual(
    await q('.growth-plan .basic-costs button').evaluateAll((buttons) => buttons.map((b) => b.dataset.cost)),
    ['manuals', 'chips', 'coins'],
  )
  assert.ok(await q('.growth-plan .cost-shift').count())
  assert.equal(await q('.cost-popover').count(), 0)
  await q('[data-cost="coins"]').hover()
  await q('[data-info="coins"]').waitFor()
  assert.match(await q('.cost-popover').innerText(), /行程币/)
  await page.keyboard.press('Escape')
  await q('.cost-popover').waitFor({ state: 'detached' })
  assert.match(await q('.chip-calendar').innerText(), /2 枚进阶芯片/)
  await click('.grade-goals button:nth-child(2)')
  assert.match(await q('.chip-calendar').innerText(), /今天/)
  assert.equal(await q('.growth-plan .cost-strip button').count(), 3)
  for (const text of await q('.growth-plan .cost-item').allTextContents())
    assert.match(text, /^\d+\s*\/\s*\d+$/)
  await click('[data-page=tasks]')
  assert.match(await q('.chip-bonus').innerText(), /下一局结算 \+2/)
  await page.close()
  console.log('Verified 50 detailed portraits, skill counts, organization links and material plans')
}

async function introductory() {
  for (const phone of [false, true]) {
    const p = newProfile(Date.now())
    Object.assign(p.heroes, { tickets: 14, pity: 36, total: 36, dry: 7 })
    const { page, q, click, read } = await open({
      phone,
      viewport: phone ? { width: 844, height: 390 } : defaults,
      init: [[key, p]],
    })
    await click('[data-page=draw]')
    assert.equal(await q('.banner-headliners button').count(), 8)
    assert.equal(await q('.draw-one').count(), 0)
    assert.equal(await q('.draw-ten span b').innerText(), '14')
    await click('[aria-label=概率与保底]')
    assert.ok((await q('.pull-notes').innerText()).includes('14 张零时车票'))
    await click('.dialog-head .icon-btn')
    await click('.draw-ten')
    const post = (await read()).heroes
    assert.equal(post.firstTrainUsed, true)
    assert.equal(post.tickets, 0)
    assert.equal(post.pity, 36)
    assert.equal(post.dry, 7)
    assert.equal(post.journal.length, 10)
    assert.ok(post.journal.some((d) => roles[d.id].rank === 'SR'))
    assert.ok(post.journal.every((d) => d.banner === 'first-train'))
    assert.equal(await q('.arrival-card').count(), 10)
    assert.match(await q('.arrival-footer').innerText(), /消耗 14 张零时车票/)
    assert.equal(await q('.arrival-footer .metal-btn').count(), 1)
    await click('.arrival-footer .metal-btn')
    assert.equal(await q('[data-banner=first-train]').count(), 0)
    await page.reload()
    await click('[data-page=draw]')
    assert.equal(await q('[data-banner=first-train]').count(), 0)
    assert.equal(await q('[data-banner]').count(), 3)
    assert.equal(await q('.draw-ten span b').innerText(), '28')
    assert.equal((await read()).heroes.total, 46)
    await page.close()
  }
  console.log('Verified exactly one 14-ticket mixed ten-pull, independent pity, receipts and reload')
}
async function practiceDeployment() {
  const full = newProfile(Date.now())
  full.story.lesson = tutorialParts
  for (const id of heroIds) full.heroes.units[id] = baseUnit(id)
  for (const t of stages.filter((t) => t.organization)) {
    const p = structuredClone(full)
    p.story.flags = Object.fromEntries(stages.slice(0, stages.indexOf(t)).map((stage) => [stage.id, 1]))
    const { q, click, page } = await open({ init: [[key, p]] })
    await click('[data-page=story]')
    assert.equal(await q('[data-stage="' + t.id + '"]').getAttribute('aria-pressed'), 'true')
    await click('.crew-swap')
    const ids = await q('[data-replace]').evaluateAll((btns) => btns.map((b) => b.dataset.replace))
    assert.deepEqual(ids, availableCrew(t, p.heroes.units))
    assert.ok(ids.length > 1 && ids.every((id) => roles[id].org === t.organization))
    await click('[data-replace="' + ids.at(-1) + '"]')
    assert.equal(await q('.mission-seat[aria-pressed=true]').getAttribute('data-operative'), ids.at(-1))
    await click('.begin-stage')
    await q('.story-hud').waitFor()
    assert.equal(await q('.field-training').count(), 0)
    assert.ok((await q('.panel').innerText()).includes(roles[ids.at(-1)].name))
    await page.close()
  }
  for (const code of ['1-5', '2-6', '3-8', '6-3']) {
    const p = newProfile(Date.now())
    p.story.lesson = tutorialParts
    const t = stages.find((t) => t.id === code)
    p.story.flags = Object.fromEntries(stages.slice(0, stages.indexOf(t)).map((stage) => [stage.id, 1]))
    const { q, click, page, read } = await open({
      init: [[key, p]],
      phone: true,
      viewport: { width: 844, height: 390 },
    })
    await click('[data-page=story]')
    await click('.begin-stage')
    const card = q('[data-training="' + code + '"]')
    await card.waitFor()
    await click('.field-choices button')
    await q('.field-training [role=status]').waitFor()
    await click('.try-it')
    await q('.dialog').waitFor()
    assert.equal(await q('.field-training').count(), 0)
    assert.equal(await read(current), null)
    await click('.dialog-head .icon-btn')
    await q('.panel .big').waitFor()
    await page.close()
  }
  console.log('Verified restricted deployments and all four optional practice prompts in live board UI')
}

async function recruitment() {
  for (const phone of [false, true]) {
    const p = newProfile(Date.now())
    p.heroes.coins = 4000
    p.heroes.tickets = 64
    p.heroes.stock = { 'speed-1': 4, 'metal-1': 2, 'power-1': 2 }
    p.heroes.units.swift.copies = 0
    p.heroes.chips = 1
    p.heroes.manuals = 20
    p.heroes.total = 49
    p.heroes.pity = 49
    const { page, q, click, read } = await open({
      phone,
      viewport: phone ? { width: 844, height: 390 } : defaults,
      init: [[key, p]],
    })
    await click('[data-page=draw]')
    assert.equal(await q('[data-banner]').count(), 4)
    await click('[data-banner=lantern]')
    assert.equal(await q('.banner-headliners button').count(), 3)
    assert.match(await q('.pity-counter').innerText(), /1 抽内/)
    await click('[aria-label=概率与保底]')
    assert.match(await q('.pull-notes').innerText(), /60%/)
    await click('.dialog-head .icon-btn')
    await click('[data-banner=beacon]')
    await click('[data-recruit="10"]')
    const d = (await read()).heroes
    assert.equal(d.tickets, 36)
    assert.equal(roles[d.journal[9].id].rank, 'SR')
    if (d.journal.some((r) => r.costume === 'skin-radar')) {
      await click('.extra-arrival')
    } else {
      await click('.arrival-footer .metal-btn')
      await click('.banner-extras')
    }
    assert.equal(await q('[data-outfit=skin-radar]').getAttribute('aria-pressed'), 'true')
    assert.equal(await q('.purchase').count(), 0)
    await click('[data-page=draw]')
    await click('[data-banner=crescent]')
    assert.equal(await q('.banner-extras').count(), 0)
    await click('[data-recruit="1"]')
    await click('.arrival-footer .metal-btn')
    assert.equal((await read()).heroes.tickets, 33)
    await click('[data-page=heroes]')
    await click('.file-card[data-hero=swift]')
    await click('.look-access')
    await click('[data-outfit=sunrise]')
    await click('.purchase')
    await click('.confirm-swap .signal-btn')
    await click('.reward-actions button')
    await click('.avatar-access')
    await click('.standby-access')
    assert.equal((await read()).items.lobbyLook, 'sunrise')
    await click('.outfit-back')
    assert.equal(await q('.hub-toast').count(), 0)
    const copies = (await read()).heroes.units.swift.copies
    await click('[data-cost=speed-1]')
    const source = q('.cost-popover')
    assert.match(await source.innerText(), /制动弹簧/)
    assert.match(await source.innerText(), /1-1\s*35%/)
    assert.match(await source.innerText(), /实战/)
    await click('.cost-close')
    await click('.promote')
    assert.equal(await q('.advance-confirm .cost-item').count(), 6)
    await click('.dialog-foot .primary')
    await click('.dialog-foot .link-btn')
    assert.equal((await read()).heroes.units.swift.level, 2)
    assert.equal((await read()).heroes.units.swift.copies, copies)
    await click('[data-page=bag]')
    await click('[data-stock=speed-1]')
    await click('.inventory-detail .link-btn')
    await click('.craft-actions .signal-btn')
    await click('.reward-actions button')
    assert.deepEqual((await read()).heroes.stock, { 'speed-2': 1 })
    await click('.recipe-page [data-back]')
    assert.equal(await q('[data-stock=speed-1]').count(), 0)
    await click('[data-page=draw]')
    await click('[aria-label=招募记录]')
    assert.equal(await q('.dispatch-log').count(), 11)
    await page.reload()
    await q('.hall-id').waitFor()
    assert.equal((await read()).items.avatarLook, 'sunrise')
    assert.equal((await read()).heroes.coins, 2800)
    assert.equal((await read()).heroes.tickets, 17)
    await page.close()
  }
  console.log(
    'Verified banner pity, pricing, skin purchases and pins, promotion and crafting on desktop and touch',
  )
}
async function ticketScreen() {
  const p = newProfile(Date.now())
  p.heroes.tickets = 28
  const { page, q, click, read } = await open({
    init: [[key, p]],
    phone: true,
    motion: true,
    viewport: { width: 844, height: 390 },
  })
  await click('[data-page=draw]')
  for (const pool of ['lantern', 'beacon', 'crescent']) {
    await click('[data-banner="' + pool + '"]')
    await q('.banner-bg').evaluate((el) => el.decode())
    assert.ok(await q('.banner-bg').evaluate((el) => el.naturalWidth > 1000))
  }
  await click('.draw-ten')
  await q('.rail-ticket time').waitFor()
  assert.equal(await q('.rail-ticket strong').innerText(), '零时车票')
  assert.match(await q('.rail-ticket time').innerText(), /^\d{2}:\d{2}$/)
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
  profile.story.lesson = tutorialParts
  profile.story.flags = Object.fromEntries(stages.map((t) => [t.id, 7]))
  profile.story.claimed = stages.map((t) => t.id)
  const viewport = phone ? { width: 844, height: 390 } : defaults
  const { page, q, click, read } = await open({ phone, viewport, init: [[key, profile]] })
  await click('[data-page=story]')
  const {
    heroes: { units },
  } = await read()
  for (let n = 0; n < 8; n++) {
    await click('[data-chapter="' + n + '"]')
    const ops = stages.filter((t) => t.chapter === n)
    const count = ops.length || tutorialParts
    assert.equal(await q('.station-path button').count(), count)
    assert.equal(await q('.station-path .passed').count(), count)
    for (let i = 0; i < count; i++) {
      const t = ops[i]
      await click(t ? '[data-stage="' + t.id + '"]' : '[data-lesson="' + i + '"]')
      assert.equal(await q('.operation-title i').innerText(), t?.id ?? '0-' + (i + 1))
      if (t) {
        assert.ok((await q('.chapter-art').innerText()).includes(cityBoard(t.city).title))
        assert.ok(!(await q('.chapter-art').innerText()).includes(t.city))
        assert.equal(await q('.transit-goals li.complete').count(), 3)
        assert.match(await q('.mission-loot').innerText(), /重访/)
        assert.ok(await q('.auto-stage').isEnabled())
        assert.deepEqual(
          await q('[data-operative]').evaluateAll((els) => els.map((e) => e.dataset.operative)),
          availableCrew(t, units).slice(0, 3),
        )
        assert.equal(await q('[data-final=true]').count(), 1)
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
          if (t.tagName === 'SMALL' && getComputedStyle(t).display === 'none') return true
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
  let balance = (await read()).heroes.coins
  for (let i = 0; i < 50; i++) {
    await q('[data-coached], .finish-lesson, .reward-actions').first().waitFor()
    const action = await q('.academy').getAttribute('data-step')
    const part = Number(await q('.academy').getAttribute('data-part'))
    visited.push(action)
    if (action === 'done') {
      stages.push(part)
      const profile = await read()
      assert.equal(profile.story.lesson, part + 1)
      if (start === 0) {
        const hero = lessonRecruit(part)
        if (hero) assert.match(await q('.reward-body').innerText(), new RegExp(roles[hero].name))
        const prize = trainingPrize(part)
        prize.coins = profile.heroes.coins - balance
        assert.ok(prize.coins >= 170 && prize.coins <= 230)
        balance = profile.heroes.coins
        for (const kind of ['chips', 'manuals', 'tickets', 'coins'])
          if (prize[kind]) assert.equal(await q('[data-reward=' + kind + '] b').innerText(), '+' + prize[kind])
        await click('.reward-actions button')
      } else {
        assert.equal(profile.heroes.coins, balance)
        await q('.lesson-finish').waitFor()
        assert.equal(await q('.reward-body, .reward-actions').count(), 0)
        assert.match(await q('.lesson-result').innerText(), /重练完成.*无奖励/)
      }
      if (part === tutorialParts - 1) {
        assert.match(await q('.final-pass').innerText(), /多数突围/)
        assert.match(await q('.arrival-count strong').innerText(), /2\s*\/\s*3/)
        assert.equal(await q('.lesson-prize').count(), start > 0 ? 0 : 1)
        assert.ok(await q('.lesson-result').evaluate((el) => el.scrollHeight <= el.clientHeight + 2))
      }
      if (part === tutorialParts - 1 || start > 0) await click('.finish-lesson')
      // The previous result stays painted until the next network is ready.
      await q('.academy[data-part="' + part + '"]').waitFor({ state: 'detached' })
      if (part === tutorialParts - 1) break
      await q('.academy[data-part="' + (part + 1) + '"]').waitFor()
      continue
    }
    assert.equal(await q('[data-coached]').count(), 1)
    await q('.coach-mask[data-ready=true]').waitFor()
    if (await q('.start-practice').count()) await click('.start-practice')
    assert.equal(await q('.coach-mask').getAttribute('data-mode'), 'play')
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
      await click('.turn-deck .round')
      assert.equal(await q('.roster').count(), 0)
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
    if (action === 'receipt') {
      assert.match(await q('.scan-receipt h1').innerText(), /1\s*个信号/)
      const unobstructed = () =>
        q('.scan-receipt').evaluate((el) => {
          const note = document.querySelector('.coach-card')
          const card = note.getBoundingClientRect()
          const report = Array.from(el.children, (child) => child.getBoundingClientRect())
          return (
            card.left >= 0 &&
            card.right <= innerWidth + 1 &&
            card.bottom <= innerHeight + 1 &&
            Array.from(note.querySelectorAll('button,span,small,strong,p')).every((child) => {
              const box = child.getBoundingClientRect()
              return box.left >= card.left - 1 && box.right <= card.right + 1
            }) &&
            report.every(
              (r) =>
                !r.width ||
                card.right <= r.left ||
                card.left >= r.right ||
                card.bottom <= r.top ||
                card.top >= r.bottom,
            )
          )
        })
      assert.ok(await unobstructed(), 'Leave the entire report visible')
      if (await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)) {
        const original = page.viewportSize()
        const sizes = phone
          ? [
              [320, 568],
              [568, 320],
              [375, 667],
              [667, 375],
              [390, 844],
              [844, 390],
              [430, 932],
              [932, 430],
              [768, 1024],
              [1024, 768],
            ]
          : [
              [800, 450],
              [816, 496],
              [844, 470],
              [900, 750],
              [912, 720],
              [960, 540],
              [1024, 576],
              [1024, 768],
              [1152, 720],
              [1280, 720],
              [1366, 768],
              [1440, 900],
              [1536, 864],
              [1600, 900],
              [1920, 820],
              [1920, 1080],
            ]
        for (const [width, height] of [...sizes, [original.width, original.height]]) {
          await page.setViewportSize({ width, height })
          await page.evaluate(
            () =>
              new Promise((done) =>
                requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))),
              ),
          )
          assert.equal(await page.locator('.viewport-cover').count(), 0)
          assert.ok(await unobstructed(), 'Receipt during resize ' + width + '×' + height)
        }
      }
    }
    if (action === 'move' && part === 2) assert.match(await q('.leg-summary').innerText(), /南京东路/)
    if (action === 'route' && part === 2) {
      if (!phone && (await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches))) {
        // Drag the destination entirely out of the drawing margin, then
        // return via the real coach control. The original hint must follow.
        const box = await q('svg.map').boundingBox()
        await page.mouse.move(box.x + 90, box.y + box.height * 0.63)
        await page.mouse.down()
        await page.mouse.move(box.x + box.width - 95, box.y + box.height * 0.63, { steps: 12 })
        await page.mouse.up()
        await q('.coach-card[data-side=parked]').waitFor()
        await click('.coach-card [aria-label=定位教学站点]')
        await q('.coach-hole:not([hidden])').waitFor()
        await click('.board button[aria-label=放大]')
        await click('.coach-card [aria-label=定位教学站点]')
        await page.waitForFunction(() => {
          const dot = document
            .querySelector('[data-stop="豫园"] [data-coached=route]')
            ?.getBoundingClientRect()
          const ring = document.querySelector('.coach-hole')?.getBoundingClientRect()
          return (
            dot &&
            ring &&
            Math.hypot(
              ring.x + ring.width / 2 - dot.x - dot.width / 2,
              ring.y + ring.height / 2 - dot.y - dot.height / 2,
            ) < 2
          )
        })
      }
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
  assert.deepEqual(stages, Array.from({length:tutorialParts}, (_,i)=>i).slice(start))
  if (start === 0) {
    for (const required of [
      'use',
      'cast',
      'route',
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
  await click('[data-lesson="7"]')
  await click('.begin-stage')
  await finishLessons(ctx, true, tutorialParts - 1)
  const after = await read()
  assert.deepEqual(after.heroes, before.heroes)
  assert.deepEqual(after.story, before.story)
  assert.equal(after.staminaFullAt, before.staminaFullAt)
  assert.equal((await read(current)).runId, resume.runId)
  await click('[data-page=hall]')
  assert.equal(await q('.continue-trip').count(), 0)
  await page.reload()
  await q('.page-hall').waitFor()
  assert.equal(await q('.coach-mask').count(), 0)
  assert.deepEqual((await read()).heroes, before.heroes)
  await page.close()
  console.log(
    'Verified touch guidance through rotation, one-time rewards and isolation from a legacy checkpoint',
  )
}

async function tutorial() {
  const { page, q, click, read } = await open()
  await click('[data-page=story]')
  assert.equal(await q('[data-chapter]').count(), 8)
  assert.equal(await q('.read-scene:enabled').count(), 1)
  assert.equal(await q('[data-chapter]:disabled').count(), 7)
  assert.equal(await q('[data-stage]').count(), 0)
  assert.equal(await q('[data-chapter="1"] b').textContent(), '未解锁')
  assert.equal(await q('[data-lesson="0"]').getAttribute('aria-pressed'), 'true')
  await click('.begin-stage')
  await q('[data-coached="roll"]').waitFor()
  await click('.start-practice')
  await click('[aria-label="重新练习本节"]')
  await q('[data-coached="roll"]').waitFor()
  await page.keyboard.press('Escape')
  await q('.story-page').waitFor()
  assert.equal((await read()).story.lesson, 0)
  await click('[data-page=hall]')
  await click('[data-page=story]')
  await click('.begin-stage')
  await finishLessons({ page, q, click, read })
  const after = await read()
  assert.equal(after.story.lesson, tutorialParts)
  assert.equal(after.staminaFullAt, 0)
  assert.equal(after.heroes.units.swift.copies, 0)
  assert.equal(after.heroes.tickets, 7)
  for (const id of lessonHeroes) assert.equal(after.heroes.units[id].level, 1)
  assert.equal(await read(current), null)
  await click('[data-chapter="1"]')
  await click('[data-stage="1-1"]')
  assert.ok((await q('.chapter-art').innerText()).includes(cityBoard(stages[0].city).title))
  assert.ok(await q('.repeat-drops').isVisible())
  assert.equal(await q('.auto-stage:enabled').count(), 0)
  const crew = availableCrew(stages[0], after.heroes.units)
  assert.ok(crew.length > 1 && !crew.includes('kite'))
  await click('.crew-swap')
  assert.deepEqual(await q('[data-replace]').evaluateAll((list) => list.map((b) => b.dataset.replace)), crew)
  await click('[data-replace="' + crew.at(-1) + '"]')
  assert.equal(await q('[data-operative][aria-pressed=true]').getAttribute('data-operative'), crew.at(-1))
  await click('.mission-skill')
  await click('.case-abilities button')
  await click('.begin-stage')
  await click('.story-hud')
  assert.match(await q('.dialog').innerText(), /主线 1-1/)
  assert.equal(staminaAt((await read()).staminaFullAt, Date.now()), staminaCap - stageCost(stages[0]))
  assert.equal(await read(current), null)
  await page.reload()
  await q('.page-hall').waitFor()
  assert.equal(await q('.story-hud,.continue-trip').count(), 0)
  assert.equal((await read()).heroes.units.swift.copies, 0)
  await page.close()
  console.log('Verified all eight guided lessons, handoff to the first chapter and in-game objectives')
}

async function finishStage({ runId, earned = 7, previous = 0, claimed = false } = {}) {
  const t = stages[0],
    m = cityBoard(t.city)
  const fixture = startStage(t, t.options[0], newProfile(Date.now()).heroes.units, 42)
  const { s } = fixture
  const [actor, mate] = s.players
  const [goal, used] = s.exits
  const stop = [...network(m).adjacent.get(goal)][0]
  actor.line = null
  actor.stats.skills = earned & 2 ? 1 : 0
  // The final ride adds one stop to the four required for the third star.
  actor.stats.stops = earned & 4 ? 3 : 0
  actor.station = stop
  actor.visits = [s.meetings[0]]
  mate.escaped = true
  mate.line = null
  mate.retiredAt = s.round - 1
  mate.station = used
  mate.visits = [s.meetings[1]]
  s.exits = s.exits.filter((n) => n !== used)
  fixture.history.origins = s.players.map((p) => p.station)
  const p = newProfile(Date.now())
  p.story.lesson = tutorialParts
  if (previous) p.story.flags[t.id] = previous
  if (claimed) p.story.claimed = [t.id]
  if (runId) fixture.runId = runId
  assert.equal(resumeSession(packSession(fixture))?.stage, t.id)
  const { page, q, click, read } = await open({
    init: [[key, p]],
    scene: packSession(fixture),
  })
  await click('.primary.big')
  await click('.action-options button:first-child')
  await q('.departure-list>button').filter({ hasText: goal }).first().click()
  await click('.primary.go')
  await q('.reward-body').waitFor()
  return { page, q, click, read, t }
}
async function stageResult() {
  const { page, q, click, read, t } = await finishStage()
  assert.ok(await q('.dialog[aria-label="主线首通奖励"]').isVisible())
  assert.match(await q('.reward-body').innerText(), /新增 3 星/)
  assert.equal(await q('[data-reward=hero]').count(), 0)
  assert.ok(await q('[data-reward=material]').count())
  const freshStatement = (await read()).matches[0]
  for (const kind of ['tickets', 'chips', 'manuals', 'coins'])
    assert.equal(await q('[data-reward=' + kind + '] b').innerText(), '+' + freshStatement.payouts[kind])
  await click('.reward-actions button')
  await q('.stage-recap').waitFor()
  assert.match(await q('.stage-recap').innerText(), /通关/)
  const record = await read()
  assert.equal(record.matches[0].challenge.earned, 7)
  assert.equal(record.story.flags[t.id], 7)
  assert.deepEqual(record.story.claimed, [t.id])
  assert.equal(Object.keys(record.heroes.units).length, 2 + lessonHeroes.length)
  assert.equal(record.heroes.tickets, 3 + record.matches[0].payouts.tickets)
  assert.equal(await read(current), null)
  await click('.stage-recap .link-btn')
  assert.equal(await q('[data-stage="1-2"]').getAttribute('aria-pressed'), 'true')
  await click('[data-page=career]')
  await click('.log-strip')
  assert.match(await q('.record-stage').innerText(), /3 星/)
  assert.match(await q('.recap .resource-row').innerText(), /零时车票/)
  assert.match(await q('.recap .resource-row').innerText(), /行程币/)
  await click('.dialog-head .icon-btn')
  await page.reload()
  await q('.primary.big').waitFor()
  assert.deepEqual(await read(), record)
  await page.close()
  console.log('Verified three stars, first clear, next stage and no repeat rewards after reload')
  // A one-star clear unlocks automation. Stars from two separate runs do
  // not qualify for the one-time three-star reward. Fixed IDs cover both rolls.
  for (const attempt of [
    { runId: 'replay-1', earned: 1, previous: 0, amount: 1 },
    { runId: 'replay-3', earned: 3, previous: 5, amount: 0 },
    { runId: 'replay-2', earned: 7, previous: 7, claimed: true, amount: 1 },
  ]) {
    const { page, q, click, read } = await finishStage(attempt)
    const { earned, previous, claimed, amount } = attempt
    assert.equal(await q('.dialog[aria-label="主线首通奖励"]').count(), 0)
    const coins = Number(await q('[data-reward=coins] b').innerText())
    assert.ok(coins >= 170 && coins <= 230)
    assert.equal(await q('[data-reward=material]').count(), amount)
    assert.equal(await q('[data-reward]').count(), 1 + amount)
    const record = await read()
    assert.equal(record.matches[0].coins, coins)
    assert.equal(record.matches[0].challenge.earned, earned)
    assert.equal(record.story.flags[t.id], previous | earned)
    assert.deepEqual(record.story.claimed, claimed ? [t.id] : [])
    assert.deepEqual(record.heroes.stock, amount ? { 'speed-1': 1 } : {})
    await click('.reward-actions button')
    await q('.stage-recap').waitFor()
    let expected = record
    if (!previous) {
      await click('.stage-recap .link-btn')
      await click('[data-stage="1-1"]')
      assert.match(await q('.mission-loot').innerText(), /首通/)
      await click('.auto-stage')
      await click('.confirm-auto')
      await q('.dialog[aria-label="代理完成"]').waitFor()
      const batch = Number(await q('[data-reward=coins] b').innerText())
      assert.ok(batch >= 170 && batch <= 230)
      assert.equal(await q('[data-reward=tickets]').count(), 0)
      expected = await read()
      assert.equal(expected.heroes.coins - record.heroes.coins, batch)
      assert.deepEqual(expected.story, record.story)
      assert.deepEqual(expected.matches, record.matches)
      assert.equal(staminaAt(expected.staminaFullAt, Date.now()), staminaCap - stageCost(t))
    }
    await page.reload()
    await q('.primary.big').waitFor()
    assert.deepEqual(await read(), expected)
    await page.close()
  }
  console.log('Verified auto access, single-run star requirements, repeat drops and reload')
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
      el.querySelector('.base-sight').getBoundingClientRect().bottom - el.getBoundingClientRect().bottom,
    overflow: el.scrollWidth - el.clientWidth,
  }))
  assert.ok(area.bottom <= 1 && area.overflow <= 1, JSON.stringify(area))
  await click('[data-page=story]')
  await click('[data-lesson="2"]')
  assert.match(await q('.operation-title').innerText(), /途中换线/)
  await click('[data-lesson="0"]')
  await click('.read-scene')
  await click('.advance-line')
  assert.match(await q('.transcript-line').innerText(), /飞影/)
  await click('.comm-actions button:first-child')
  await click('.begin-stage')
  await q('[data-coached="roll"]').waitFor()
  assert.ok(
    (await q('.board .mini-overview').textContent()).includes(
      Object.keys(cityBoard('上海').stations).length + ' 站',
    ),
  )
  await click('.leave-lesson')
  await click('[data-page=draw]')
  await click('[data-banner=beacon]')
  await click('.draw-one')
  await click('.arrival-footer .metal-btn')
  assert.equal((await read()).heroes.tickets, 0)
  await click('[data-page=hall]')
  await click('.map-setting')
  assert.equal(await q('.zone-label').count(), zones.length)
  await click('[data-zone="' + zoneFor('shanghai-full').id + '"]')
  await click('[data-map=shanghai-full]')
  await click('.map-confirm')
  await click('.launch-game')
  await click('.launch-page footer button')
  await click('.blind-seat')
  assert.equal(await q('.ability-options button').count(), 1)
  assert.equal(await q('.ability-options button:enabled').count(), 1)
  await click('.dialog-foot .primary')
  await click('.blind-lock .primary')
  assert.equal(await q('.planning .blind-seat').count(), 1)
  assert.equal(await q('.planning .blind-seat').getAttribute('data-seat'), 'runner1')
  assert.ok(await q('.blind-lock .primary').isDisabled())
  await click('.blind-tools button:last-child')
  assert.equal(await q('.planning .assigned').count(), 1)
  assert.ok(await q('.blind-lock .primary').isEnabled())
  await click('.blind-lock .primary')
  await q('.panel .primary.big').waitFor()
  assert.equal(await read(current), null)
  async function board() {
    const ok = await q('.workspace').evaluate((root) => {
      const box = (sel) => root.querySelector(sel).getBoundingClientRect()
      const map = box('.board'),
        panel = box('.panel'),
        bar = box('.quick-panel')
      return (
        Math.abs(map.width - innerWidth) <= 1 &&
        map.height >= innerHeight * 0.67 &&
        Math.abs(map.bottom - panel.top) < 1 &&
        Math.abs(panel.width - map.width) <= 1 &&
        Math.abs(panel.bottom - innerHeight) <= 1 &&
        bar.bottom <= innerHeight + 1 &&
        document.documentElement.scrollHeight <= innerHeight + 1
      )
    })
    assert.ok(ok, 'Map, action and tools visible simultaneously')
  }
  await board()
  const framing = () =>
    q('svg.map>g')
      .first()
      .evaluate((g) => {
        const { x, y, width, height } = g.closest('.board').getBoundingClientRect()
        return [x, y, width, height, g.getScreenCTM().toString()]
      })
  const startFrame = await framing()
  await click('.seat-profile')
  await q('.field-dossier .traits').waitFor()
  await q('.field-dossier .seat-effects').waitFor()
  assert.deepEqual(await framing(), startFrame)
  await click('.dialog-head .icon-btn')
  await click('.quick-panel button:nth-child(2)')
  await q('.panel .hand').waitFor()
  assert.deepEqual(await framing(), startFrame)
  await click('.quick-panel button:nth-child(3)')
  await q('.near-report').waitFor()
  await click('.dialog-head .icon-btn')
  await click('.quick-panel button:first-child')
  await click('.primary.big')
  await q('.rolled-face').waitFor()
  const rolled = Number(await q('.rolled-face').innerText())
  assert.ok(rolled > 0)
  await click('.action .roll-stats')
  await q('.turn-breakdown .ticket-value').waitFor()
  assert.deepEqual(await framing(), startFrame)
  await click('.dialog-head .icon-btn')
  await board()
  if (full) {
    await page.setViewportSize({ width: short, height: long })
    await check('rotated')
    await q('.rolled-face').waitFor()
    assert.equal(await read(current), null)
    assert.equal(Number(await q('.rolled-face').innerText()), rolled)
    await board()
    await click('[aria-label="定位我的特员"]')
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
  assert.equal(await q('.home-brand,.new-btn').count(), 0)
  if (full) {
    const before = await read()
    await click('.match-settings[aria-label=游戏设置]')
    await q('.mixer').waitFor()
    await click('.dialog-foot button:has-text("继续游戏")')
    assert.equal(Number(await q('.rolled-face').innerText()), rolled)
    await click('.match-settings')
    await click('.exit-match')
    await q('.page-hall').waitFor()
    assert.equal(await q('.turn-deck,.veil').count(), 0)
    const after = await read()
    assert.deepEqual(after.matches, before.matches)
    assert.deepEqual(after.heroes, before.heroes)
  }
  await page.reload()
  await q('.page-hall').waitFor()
  assert.equal(await q('.continue-trip').count(), 0)
  assert.equal(await read(current), null)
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
  game.s.seed = 1
  const { page, q, click, read, shot } = await open({
    phone: true,
    viewport: { width: 844, height: 390 },
    scene: packSession(game),
  })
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
    assert.equal((await shot()).s.intel.energy, 7)
    assert.equal(await q('.scan-receipt').count(), 0)
    await click('.scan-commit .secondary')
    await q('.scan-controls').evaluate((el) => {
      el.scrollTop = 0
    })
  }
  await page.close()
  console.log('Verified cost review, scrolling and repeated taps in both orientations')
}

// Measure frames across real board interactions, including dice and mesh movement.
// The same interaction checks run against reduced motion in the normal smoke suite.
async function lessonMotion(phone) {
  const viewport = phone ? { width: 844, height: 390 } : { width: 1440, height: 810 }
  const ctx = await open({ motion: true, viewport, phone })
  const { page, click, q } = ctx
  await click('[data-page=story]')
  await click('.begin-stage')
  await q('.start-practice').waitFor()
  await q('body').evaluate(() => {
    const samples = [],
      overlap = new Set(),
      played = new Set()
    let shown, frame, previous
    const sample = () => {
      const now = performance.now()
      const root = document.querySelector('.academy')
      if (root && previous) samples.push(now - previous)
      previous = now
      const part = root?.dataset.part
      const layer = root?.querySelector('.coach-mask')
      if (layer?.dataset.mode === 'play') {
        played.add(part)
        if (layer.dataset.ready && layer.querySelector('.coach-card')) {
          const target = root.querySelector('[data-coached]')
          if (target !== shown) {
            shown = target
            if (
              !target ||
              root.querySelector('.toss,.pulse-anchor,.move-light') ||
              ['rolling', 'riding', 'landed'].includes(root.dataset.step)
            ) {
              overlap.add(part + '-' + root.dataset.step + ' before motion has settled')
            }
          }
        }
      } else if (layer?.dataset.mode === 'explain' && played.has(part)) {
        overlap.add(part + ' dimmed again')
      }
      frame = requestAnimationFrame(sample)
    }
    frame = requestAnimationFrame(sample)
    window.finishSample = () => {
      cancelAnimationFrame(frame)
      const elapsed = samples.reduce((a, b) => a + b, 0)
      samples.sort((a, b) => a - b)
      return {
        overlap: [...overlap],
        parts: played.size,
        frames: samples.length,
        fps: +((1000 * samples.length) / elapsed).toFixed(1),
        'P90 ms': +samples[Math.floor(samples.length * 0.9)].toFixed(1),
        '>60 ms': samples.filter((n) => n > 60).length,
        'max ms': +samples.at(-1).toFixed(1),
      }
    }
  })
  await finishLessons(ctx, phone)
  const { overlap, parts, ...stats } = await q('body').evaluate(() => window.finishSample())
  assert.deepEqual(overlap, [])
  assert.equal(parts, tutorialParts)
  assert.ok(stats.frames > 0)
  await page.close()
  return { viewport: viewport.width + '×' + viewport.height, ...stats }
}
try {
  if (process.argv.includes('--motion')) {
    console.table([await lessonMotion(false), await lessonMotion(true)])
  } else if (process.argv.includes('--costumes')) {
    await dynamicOutfit(false)
    await dynamicOutfit(true)
  } else if (process.argv.includes('--market')) {
    await dailyTrade(false)
    await dailyTrade(true)
  } else {
    await landscape(390, 844, true)
    await landscape(320, 568, false)
    await landscape(430, 932, false)
    await touchScan()
    await cityLife()
    await dynamicOutfit(false)
    await dynamicOutfit(true)
    await shopAndCollection(false)
    await shopAndCollection(true)
    await dailyTrade(false)
    await dailyTrade(true)
    await maps()
    await rosterOrder(false)
    await rosterOrder(true)
    await rosterNavigation(false)
    await rosterNavigation(true)
    await dossierControls()
    await dossier()
    await introductory()
    await practiceDeployment()
    await recruitment()
    await ticketScreen()
    await chapterBrowser(false)
    await chapterBrowser(true)
    await tutorial()
    await touchLessons()
    await stageResult()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
