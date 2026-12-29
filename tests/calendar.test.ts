import assert from 'node:assert/strict'
import test from 'node:test'
import { attendanceDays, attendanceGifts, calendar, nextCheckDelay } from '../src/ui/hub/calendar'
import { newProfile, periodKeys, updateProfile, type Profile } from '../src/ui/hub/progress'
import { awardFor } from '../src/ui/hub/rewards'
import { checkedProfile } from '../src/ui/hub/profileStore'
import { emptyPassport } from '../src/ui/passport'
import { disciplines } from '../src/ui/hub/materials'

const at = (year: number, month: number, date: number) => new Date(year, month - 1, date, 12).getTime()
const day = (year: number, month: number, date: number) => periodKeys(at(year, month, date)).day
test('每分钟检查日期，跨月、跨年和闰日到本地零点立即刷新', () => {
  for (const end of [new Date(2026, 11, 30), new Date(2027, 0, 1), new Date(2028, 2, 1)]) {
    const midnight = end.getTime()
    assert.equal(nextCheckDelay(midnight - 61_000), 60_000)
    assert.equal(nextCheckDelay(midnight - 35_020), 35_020)
    assert.equal(nextCheckDelay(midnight - 1), 1)
    assert.equal(nextCheckDelay(midnight), 60_000)
  }
})

test('跨日时旧按钮失效，今日格和领取按钮共用一次到账记录', () => {
  const midnight = new Date(2026, 11, 30).getTime()
  const before = newProfile(midnight - 1)
  const stale = { type: 'attend', day: before.day.key } as const
  const today = updateProfile(before, stale, midnight)
  assert.equal(awardFor(before, today, stale), undefined)
  assert.equal(today.heroes.coins, before.heroes.coins)
  const action = { ...stale, day: today.day.key }
  const signed = updateProfile(today, action, midnight)
  assert.deepEqual(signed.signIns, [today.day.key])
  assert.equal(signed.heroes.coins, before.heroes.coins + 10)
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
  assert.equal(month.heroes.coins, 20)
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
  assert.ok(gifts.every((g) => g.coins === 10 && g.manuals === 2 && !g.tickets))
  assert.equal(gifts.filter((g) => g.chips).length, 4)
})
