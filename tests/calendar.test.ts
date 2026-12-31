import assert from 'node:assert/strict'
import test from 'node:test'
import {
  attendanceDays,
  attendanceGifts,
  beijingDay,
  beijingHour,
  beijingTime,
  calendar,
  nextCheckDelay,
} from '../src/ui/hub/calendar'
import { alignServerDay, newProfile, periodKeys, updateProfile, type Profile } from '../src/ui/hub/progress'
import { awardFor } from '../src/ui/hub/rewards'
import { checkedProfile } from '../src/ui/hub/profileStore'
import { emptyPassport } from '../src/ui/passport'
import { disciplines } from '../src/ui/hub/materials'
import { staminaCap, staminaInterval } from '../src/ui/hub/campaign'

const at = (year: number, month: number, date: number) => Date.UTC(year, month - 1, date, 4)
const day = (year: number, month: number, date: number) => periodKeys(at(year, month, date)).day
test('每分钟检查日期，跨月、跨年和闰日到北京时间零点立即刷新', () => {
  for (const end of ['2026-12-30', '2027-01-01', '2028-03-01']) {
    const midnight = Date.parse(end + 'T00:00:00+08:00')
    assert.equal(nextCheckDelay(midnight - 61_000), 60_000)
    assert.equal(nextCheckDelay(midnight - 35_020), 35_020)
    assert.equal(nextCheckDelay(midnight - 1), 1)
    assert.equal(nextCheckDelay(midnight), 60_000)
  }
})

test('跨日时旧按钮失效，今日格和领取按钮共用一次到账记录', () => {
  const midnight = Date.parse('2026-12-30T00:00:00+08:00')
  const before = newProfile(midnight - 1)
  const stale = { type: 'attend', day: before.day.key } as const
  const today = updateProfile(before, stale, midnight)
  assert.equal(awardFor(before, today, stale), undefined)
  assert.equal(today.heroes.coins, before.heroes.coins)
  const action = { ...stale, day: today.day.key }
  const signed = updateProfile(today, action, midnight)
  assert.deepEqual(signed.signIns, [today.day.key])
  assert.equal(signed.heroes.coins, before.heroes.coins + 100)
  assert.equal(signed.xp, before.xp + 20)
  assert.deepEqual(signed.heroes.stock, attendanceGifts(30).stock)
  assert.match(awardFor(today, signed, action)!.source, /12 月 30 日/)
  const restored = checkedProfile(signed, emptyPassport(), midnight)
  assert.equal(updateProfile(restored, action, midnight + 1), restored)
  assert.equal(awardFor(restored, restored, action), undefined)
})

test('签到表使用自然月和周一开头，兼容闰日、跨年和六周月份', () => {
  const leap = day(2028, 2, 29)
  assert.deepEqual(calendar(leap), {
    date: 29,
    year: 2028,
    month: 2,
    length: 29,
    first: leap - 28,
    offset: 1,
  })
  assert.equal(calendar(day(2027, 2, 1)).length, 28)
  assert.equal(calendar(day(2026, 11, 1)).offset, 6)
  assert.equal(calendar(day(2027, 1, 1)).offset, 4)
  assert.deepEqual(attendanceDays([leap + 1, leap, leap, leap - 28, leap - 29, '00', null], leap), [
    leap - 28,
    leap,
  ])
})
test('漏签不自动发放，跨月清表，不可补签或预领，旧版签到不会重复到账', () => {
  const now = at(2026, 12, 28)
  const p = newProfile(now)
  const redeem = (p: Profile, when: number) =>
    updateProfile(p, { type: 'attend', day: periodKeys(when).day }, when)
  const old = structuredClone(p)
  old.day.claimed.push('day-check')
  const migrated = checkedProfile(old, emptyPassport(), now)
  assert.deepEqual(migrated.signIns, [p.day.key])
  assert.equal(redeem(migrated, now), migrated)
  assert.equal(updateProfile(p, { type: 'attend', day: p.day.key + 1 }, now), p)
  const signed = redeem(p, now)
  assert.equal(signed.heroes.chips, p.heroes.chips + 1)
  const month = redeem(signed, at(2026, 12, 30))
  assert.equal(month.heroes.coins, 200)
  assert.equal(month.heroes.tickets, p.heroes.tickets)
  assert.equal(month.signIns.length, 2)
  assert.equal(redeem(month, at(2026, 12, 29)), month)
  const next = updateProfile(month, { type: 'refresh' }, at(2027, 1, 1))
  assert.deepEqual(next.signIns, [])
  assert.equal(next.heroes.coins, month.heroes.coins)
  assert.equal(awardFor(month, next, { type: 'refresh' }), undefined)
})
test('每月签到补给涵盖五种专业的二阶材料，不额外提供零时车票', () => {
  const gifts = Array.from({ length: 31 }, (_, i) => attendanceGifts(i + 1))
  assert.deepEqual(
    gifts.flatMap((g) => Object.keys(g.stock)).slice(0, 5),
    disciplines.map((d) => d + '-2'),
  )
  assert.ok(gifts.every((g) => g.coins === 100 && g.manuals === 2 && !g.tickets))
  assert.equal(gifts.filter((g) => g.chips).length, 4)
})

test('北京时间的车票、昼夜和游戏日期同时跨年，与主机时区无关', () => {
  const midnight = Date.parse('2026-12-31T16:00:00Z')
  assert.equal(beijingTime(midnight - 1, true), '23:59:59')
  assert.equal(beijingHour(midnight - 1), 23)
  assert.equal(beijingTime(midnight), '00:00')
  assert.equal(beijingHour(midnight), 0)
  assert.equal(beijingDay(midnight), day(2027, 1, 1))
  assert.equal(beijingDay(midnight - 1), day(2026, 12, 31))
})

test('校正旧版的未来日期保留签到与限购，不发放第二次奖励', () => {
  const now = at(2026, 12, 30)
  const future = at(2027, 1, 5)
  const p = newProfile(future)
  p.staminaFullAt = future + staminaInterval
  p.day.purchases = { manuals: 1 }
  p.day.trades = ['bastion']
  const claimed = updateProfile(p, { type: 'attend', day: p.day.key }, future)
  const fixed = alignServerDay(claimed, now)
  assert.deepEqual(fixed.heroes, claimed.heroes)
  assert.equal(fixed.day.key, beijingDay(now))
  assert.equal(fixed.week.key, periodKeys(now).week)
  assert.equal(fixed.staminaFullAt, now + staminaCap * staminaInterval)
  assert.deepEqual(fixed.day.purchases, p.day.purchases)
  assert.deepEqual(fixed.day.trades, p.day.trades)
  assert.deepEqual(fixed.signIns, [fixed.day.key])
  assert.equal(alignServerDay(fixed, now), fixed)
  assert.equal(updateProfile(fixed, { type: 'attend', day: fixed.day.key }, now), fixed)
  assert.equal(alignServerDay(fixed, future), fixed)
})
