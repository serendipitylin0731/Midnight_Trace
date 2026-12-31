import assert from 'node:assert/strict'
import test from 'node:test'
import { cityBoard } from '../src/maps/catalog'
import { fresh } from '../src/ui/session'
import { startStage } from '../src/ui/hub/endgame'
import { lessonRecruit, tutorialParts, stages, prizeFor } from '../src/ui/hub/campaign'
import { newProfile, updateProfile, type Action, type Profile } from '../src/ui/hub/progress'
import { awardFor } from '../src/ui/hub/rewards'

const now = Date.parse('2026-12-27T23:55:00+08:00')
function submit(p: Profile, action: Action, date = now, random?: () => number) {
  const next = updateProfile(p, action, date, random)
  const receipt = awardFor(p, next, action)
  const items = Object.fromEntries((receipt?.items ?? []).map((i) => [i.kind, i.amount]))
  return { next, receipt, items }
}
test('签到列出行程币、手册与生涯经验的实际增量和余额，重领不弹窗', () => {
  const p = newProfile(now)
  const claim = { type: 'attend', day: p.day.key } as const
  const { next, receipt, items } = submit(p, claim)
  assert.equal(receipt?.title, '签到成功')
  assert.deepEqual(items, { coins: 100, manuals: 2, xp: 20 })
  assert.deepEqual(
    receipt?.items.map((i) => i.total),
    [100, 5, 20],
  )
  assert.equal(submit(next, claim).receipt, undefined)
})
test('一键领取逐项列出新领取的每日、每周、成长任务并显示生涯升级', () => {
  const p = newProfile(now)
  p.xp = 181
  p.heroes.total = 1
  p.week.stats.wins = 2
  p.signIns.push(p.day.key)
  p.day.stats.games = 1
  const { receipt, items, next } = submit(p, { type: 'claim' })
  assert.deepEqual(
    receipt?.tasks?.map((t) => t.id),
    ['day-game', 'week-win', 'road-draw'],
  )
  assert.deepEqual(items, { tickets: 1, coins: 500, manuals: 7, xp: 170 })
  assert.equal(receipt?.details.length, 1)
  assert.equal(submit(next, { type: 'claim' }).receipt, undefined)
})
test('周一补发不包含永久任务和已领过的任务，读档不会重发', () => {
  const p = newProfile(now)
  p.heroes.total = 1
  p.day.stats.games = 1
  p.signIns.push(p.day.key)
  p.week.stats.wins = 2
  const tomorrow = now + 3600000
  const { next, receipt, items } = submit(p, { type: 'refresh' }, tomorrow)
  assert.equal(receipt?.title, '任务奖励补发')
  assert.deepEqual(
    receipt?.tasks?.map((t) => t.id),
    ['day-game', 'week-win'],
  )
  assert.deepEqual(items, { tickets: 1, coins: 400, manuals: 5, xp: 140 })
  assert.equal(submit(next, { type: 'refresh' }, tomorrow).receipt, undefined)
  assert.equal(submit(next, { type: 'attend', day: p.day.key }, tomorrow).receipt, undefined)
  assert.equal(submit(next, { type: 'restore', profile: p }, tomorrow).receipt, undefined)
})

test('教学每一节都发放单独的首通收据，满级特员也发放同名卡', () => {
  let p = newProfile(now)
  for (let i = 0; i < tutorialParts; i++) {
    const id = lessonRecruit(i)
    if (id && i === 3) p.heroes.units[id] = { level: 5, copies: 0, ability: id }
    const action = { type: 'lesson', part: i } as const
    const { next, receipt, items } = submit(p, action)
    assert.equal(receipt?.title, '实操首通奖励')
    const hero = receipt?.items.find((k) => k.kind === 'hero')
    assert.equal(hero?.id, id)
    assert.equal(hero?.amount, id ? 1 : undefined)
    if (i === 3) {
      assert.match(hero!.name, /同名卡$/)
      assert.equal(hero?.total, 1)
    }
    assert.equal(items.chips ?? 0, i % 2)
    assert.equal(items.manuals, 1 + (i % 2))
    assert.ok(items.coins >= 170 && items.coins <= 230)
    assert.equal(items.coins, next.heroes.coins - p.heroes.coins)
    assert.equal(items.tickets ?? 0, i % 2)
    assert.equal(items.material, 1)
    assert.equal(submit(next, action).receipt, undefined)
    const replay = submit(next, { ...action, replay: true })
    assert.equal(replay.receipt, undefined)
    assert.equal(replay.next, next)
    p = next
  }
})
test('特员调货收据列明使用的同名卡与实际到账物资，重复操作和缺卡都不弹窗', () => {
  const p = newProfile(now)
  p.heroes.units.swift!.copies = 2
  p.heroes.stock['speed-1'] = 3
  const op = { type: 'dispatchSupply', id: 'swift', key: 'speed-1', previous: 2 } as const
  const { next, receipt } = submit(p, op)
  assert.equal(receipt?.title, '特员调货')
  assert.match(receipt!.source, /消耗 飞影同名卡 ×1.*剩余 1/)
  assert.deepEqual(receipt?.items, [
    { kind: 'material', id: 'speed-1', name: '制动弹簧', amount: 4, total: 7 },
  ])
  assert.equal(submit(next, op).receipt, undefined)
  const training = submit(next, { ...op, key: 'training', previous: 1 })
  assert.deepEqual(training.items, { manuals: 4, chips: 1 })
  assert.equal(training.next.heroes.units.swift?.copies, 0)
  assert.equal(submit(training.next, { ...op, previous: 0 }).receipt, undefined)
})
test('主线首通、重玩、失败的奖励区分，发放按真实增量核算', () => {
  const p = newProfile(now),
    t = stages[0]
  p.story.lesson = tutorialParts
  function finish(escaped: boolean) {
    const match = startStage(t, t.options[0], p.heroes.units, 513)
    match.s.phase = 'end'
    match.s.winner = escaped ? 'runner' : 'hunter'
    match.s.players[0].escaped = escaped
    Object.assign(match.s.players[0].stats, { skills: 1, stops: 4 })
    return { type: 'settle', match } as const
  }
  const first = finish(true)
  const { next, receipt, items } = submit(p, first)
  assert.equal(receipt?.title, '主线首通奖励')
  assert.ok(items.coins >= 440 && items.coins <= 560)
  assert.equal(items.coins, next.heroes.coins - p.heroes.coins)
  assert.equal(items.tickets, prizeFor(t, true).tickets)
  assert.equal(items.hero, undefined)
  assert.equal(items.material, 2)
  assert.equal(submit(next, first).receipt, undefined)
  const revisit = finish(true)
  revisit.match.runId = 'reward-1'
  const hit = submit(next, revisit)
  assert.deepEqual(hit.items, { coins: 193, material: 1 })
  assert.equal(submit(hit.next, revisit).receipt, undefined)
  const miss = finish(true)
  miss.match.runId = 'reward-2'
  const repeat = submit(hit.next, miss)
  assert.deepEqual(repeat.items, { coins: 198 })
  assert.equal(submit(repeat.next, finish(false)).receipt, undefined)
})
test('兑换与合成收据包含具体物品和花费，余额不足与重复请求不会发放', () => {
  const p = newProfile(now)
  const op = { type: 'swap', id: 'violet' } as const
  assert.equal(submit(p, op).receipt, undefined)
  p.heroes.tickets = 18
  const { receipt, next } = submit(p, op)
  assert.equal(receipt?.title, '兑换成功')
  assert.match(receipt?.source ?? '', /16 张零时车票/)
  assert.equal(receipt?.items[0].id, 'violet')
  assert.equal(submit(next, op).receipt, undefined)
  next.heroes.stock = { 'intel-2': 4, 'optic-2': 2, 'logic-1': 4 }
  const make = { type: 'craft', id: 'intel-3', quantity: 2 } as const
  const receipt2 = submit(next, make)
  assert.deepEqual(receipt2.items, { material: 2 })
  assert.deepEqual(receipt2.next.heroes.stock, { 'intel-3': 2 })
  assert.match(receipt2.receipt!.source, /短波天线 ×4、偏光镜组 ×2、硅晶片 ×4/)
  assert.equal(receipt2.receipt?.items[0].id, 'intel-3')
  assert.equal(submit(receipt2.next, make).receipt, undefined)
})

test('achievement receipts include newly unlocked cosmetics from individual and bulk claims without duplicates', () => {
  const p = newProfile(now)
  p.stats.catches = 1
  p.stats.escapes = 1
  p.stats.locks = 1
  p.record.tickets.push('shanghai-runner')
  p.items.owned.push('spark')
  const action = { type: 'claim', group: 'road', id: 'road-caught' } as const
  const { next, receipt } = submit(p, action)
  assert.equal(receipt?.title, '成就奖励')
  assert.deepEqual(
    receipt?.items.filter((t) => t.kind === 'item').map((t) => t.id),
    ['scarlet'],
  )
  assert.ok(next.items.owned.includes('scarlet'))
  assert.equal(submit(next, action).receipt, undefined)
  const all = submit(next, { type: 'claim' })
  assert.deepEqual(
    all.receipt?.items.filter((t) => t.kind === 'item').map((t) => t.id),
    ['bamboo', 'jade'],
  )
  assert.equal(all.next.items.owned.filter((id) => id === 'spark').length, 1)
  assert.equal(submit(all.next, { type: 'claim' }).receipt, undefined)
})
