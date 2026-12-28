import assert from 'node:assert/strict'
import test from 'node:test'
import { cityBoard } from '../src/maps/catalog'
import { fresh } from '../src/ui/session'
import { stages } from '../src/ui/hub/campaign'
import { newProfile, updateProfile, type Action, type Profile } from '../src/ui/hub/progress'
import { awardFor } from '../src/ui/hub/rewards'

const now = new Date(2026, 11, 27, 23, 55).getTime()
function submit(p: Profile, action: Action, date = now) {
  const next = updateProfile(p, action, date)
  const receipt = awardFor(p, next, action)
  const items = Object.fromEntries((receipt?.items ?? []).map((i) => [i.kind, i.amount]))
  return { next, receipt, items }
}
test('签到列出双券、手册与生涯经验的实际增量和余额，重领不弹窗', () => {
  const p = newProfile(now)
  const claim = { type: 'claim', group: 'day', id: 'day-check', period: p.day.key } as const
  const { next, receipt, items } = submit(p, claim)
  assert.equal(receipt?.title, '签到成功')
  assert.deepEqual(items, { tickets: 1, passes: 1, manuals: 2, xp: 20 })
  assert.deepEqual(
    receipt?.items.map((i) => i.total),
    [11, 11, 5, 20],
  )
  assert.equal(submit(next, claim).receipt, undefined)
})
test('一键领取逐项列出新领取的每日、每周、成长任务并显示生涯升级', () => {
  const p = newProfile(now)
  p.xp = 181
  p.items.total = 1
  p.week.stats.wins = 2
  p.day.claimed.push('day-check')
  p.day.stats.games = 1
  const { receipt, items, next } = submit(p, { type: 'claim' })
  assert.deepEqual(
    receipt?.tasks?.map((t) => t.id),
    ['day-game', 'week-win', 'road-draw'],
  )
  assert.deepEqual(items, { tickets: 5, passes: 5, manuals: 7, xp: 170 })
  assert.equal(receipt?.details.length, 1)
  assert.equal(submit(next, { type: 'claim' }).receipt, undefined)
})
test('周一补发不包含永久任务和已领过的任务，读档不会重发', () => {
  const p = newProfile(now)
  p.items.total = 1
  p.day.stats.games = 1
  p.day.claimed.push('day-check')
  p.week.stats.wins = 2
  const tomorrow = now + 3600000
  const { next, receipt, items } = submit(p, { type: 'refresh' }, tomorrow)
  assert.equal(receipt?.title, '任务奖励补发')
  assert.deepEqual(
    receipt?.tasks?.map((t) => t.id),
    ['day-game', 'week-win'],
  )
  assert.deepEqual(items, { tickets: 4, passes: 4, manuals: 5, xp: 140 })
  assert.equal(submit(next, { type: 'refresh' }, tomorrow).receipt, undefined)
  assert.equal(
    submit(next, { type: 'claim', group: 'day', period: p.day.key, id: 'day-check' }, tomorrow).receipt,
    undefined,
  )
  assert.equal(submit(next, { type: 'restore', profile: p }, tomorrow).receipt, undefined)
})
test('教学通关只展示一次，溢出同名卡折算进手册', () => {
  let p = newProfile(now)
  for (const part of [0, 1, 2]) {
    const step = submit(p, { type: 'lesson', part })
    assert.equal(step.receipt, undefined)
    p = step.next
  }
  const action = { type: 'lesson', part: 3 } as const
  const { next, receipt, items } = submit(p, action)
  assert.deepEqual(items, { hero: 1, tickets: 5, manuals: 5, chips: 1 })
  assert.equal(receipt?.items.find((i) => i.kind === 'hero')?.name, '飞影同名卡')
  assert.equal(submit(next, action).receipt, undefined)
  p.heroes.units.swift!.level = 5
  const full = submit(p, action)
  assert.deepEqual(full.items, { tickets: 5, manuals: 9, chips: 1 })
  assert.match(full.receipt!.details.join(' '), /飞影.*4 本/)
})
test('主线首通、重玩、超额折算与每日余量按本局结算核算', () => {
  const p = newProfile(now)
  p.story.lesson = 4
  const stage = stages[0]
  const m = cityBoard(stage.city)
  const sheet = fresh(m, m.settings, ['runner1'], 27123)
  sheet.stage = stage.id
  sheet.s.phase = 'end'
  sheet.s.winner = 'hunter'
  sheet.s.players[0].visits = sheet.s.meetings.slice(0, 1)
  sheet.s.players[0].stats.changes = 1
  const action = { type: 'settle', match: sheet } as const
  const first = submit(p, action)
  assert.equal(first.receipt?.title, '主线首通奖励')
  assert.equal(first.receipt?.items.find((i) => i.kind === 'hero')?.detail, '新特员入队')
  assert.deepEqual(first.items, { hero: 1, tickets: 6, manuals: 14, chips: 2, xp: 100, passes: 1 })
  assert.ok(first.receipt?.details.includes('主线新增 2 星'))
  assert.equal(submit(first.next, action).receipt, undefined)
  const retry = submit(first.next, { type: 'settle', match: { ...sheet, runId: 'second' } })
  assert.deepEqual(retry.items, { tickets: 3, manuals: 4, chips: 1, xp: 100, passes: 1 })
  const third = submit(retry.next, { type: 'settle', match: { ...sheet, runId: 'third' } })
  assert.equal(third.items.chips, undefined)
  p.heroes.units.ink = { level: 5, copies: 0, ability: 'ink' }
  assert.deepEqual(submit(p, action).items, { tickets: 6, manuals: 18, chips: 2, xp: 100, passes: 1 })
  assert.equal(submit(p, { type: 'settle', match: { ...sheet, humans: [] } }).receipt, undefined)
})
test('星屑兑换显示外观与成本，取消、余额不足和重复操作不会发放', () => {
  const p = newProfile(now)
  const swap = { type: 'swap', id: 'lagoon' } as const
  assert.equal(submit(p, swap).receipt, undefined)
  p.items.pieces = 120
  const { next, receipt, items } = submit(p, swap)
  assert.deepEqual(items, { item: 1 })
  assert.equal(receipt?.items[0].id, 'lagoon')
  assert.match(receipt!.source, /消耗 60 星屑/)
  assert.equal(submit(next, swap).receipt, undefined)
  assert.equal(submit(next, { type: 'wear', id: 'lagoon' }).receipt, undefined)
})
