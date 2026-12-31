import assert from 'node:assert/strict'
import test from 'node:test'
import { emptyPassport } from '../src/ui/passport'
import { checkedProfile } from '../src/ui/hub/profileStore'
import { backupData, parseBackup } from '../src/ui/hub/profileTransfer'
import { newProfile, updateProfile } from '../src/ui/hub/progress'
import { awardFor } from '../src/ui/hub/rewards'
import { offers, stockOf, type Order } from '../src/ui/hub/store'

const now = Date.parse('2026-12-27T23:59:00+08:00')
const later = now + 60_000
const start = () => {
  const p = newProfile(now)
  p.heroes.coins = 12000
  p.heroes.tickets = 16
  return p
}
const order: Order = { type: 'order', id: 'manuals', day: start().day.key, quantity: 1, previous: 0 }

test('旧档保留车票与行程币、已有外观与护照纪念票，零时车票不能抵扣行程币', () => {
  const p = start()
  p.record.tickets = ['shanghai-runner']
  p.items.owned.push('tracker')
  const loaded = parseBackup(backupData(p, now))!.profile
  assert.deepEqual(loaded, p)
  loaded.heroes.tickets = 15
  assert.equal(updateProfile(loaded, { type: 'swap', id: 'sunrise' }, now), loaded)
  loaded.heroes.coins = 0
  assert.equal(updateProfile(loaded, { type: 'swap', id: 'lagoon' }, now), loaded)
  assert.equal(updateProfile(loaded, order, now), loaded)
  loaded.heroes.tickets = 16
  const after = updateProfile(loaded, { type: 'swap', id: 'sunrise' }, now)
  assert.equal(after.heroes.tickets, 0)
  assert.equal(after.heroes.coins, 0)
  assert.deepEqual(after.record.tickets, p.record.tickets)
  assert.ok(after.items.owned.includes('sunrise'))
})

test('逐项购买每日补给，单独限购、据实扣款和显示入账，读档和导入都保留限购量', () => {
  let p = start()
  assert.equal(offers.length, 22)
  for (const o of offers) {
    const op = { ...order, id: o.id, quantity: o.limit }
    const next = updateProfile(p, op, now)
    const receipt = awardFor(p, next, op)
    assert.match(receipt!.source, new RegExp('消耗 ' + o.price * o.limit + ' 枚行程币'))
    assert.equal(receipt!.items.length, 1)
    assert.equal(receipt!.items[0].amount, o.amount * o.limit)
    assert.equal(stockOf(next.heroes, o.id) - stockOf(p.heroes, o.id), o.amount * o.limit)
    assert.equal(p.heroes.coins - next.heroes.coins, o.price * o.limit)
    assert.equal(p.heroes.tickets, next.heroes.tickets)
    assert.equal(next.day.purchases?.[o.id], o.limit)
    assert.equal(updateProfile(next, { ...op, quantity: 1, previous: o.limit }, now), next)
    p = next
  }
  assert.deepEqual(parseBackup(backupData(p, now))!.profile, p)
  assert.deepEqual(checkedProfile(JSON.parse(JSON.stringify(p)), emptyPassport(), now), p)
})

test('过期、重复、非法和超过余额的订单均不扣款，跨日后独立补货', () => {
  const p = start()
  p.heroes.coins = 400
  const purchased = updateProfile(p, order, now)
  assert.equal(purchased.heroes.coins, 200)
  for (const op of [
    order,
    { ...order, id: 'speed-4' as const },
    { ...order, id: 'toString' as never },
    ...[0, -1, 1.1, NaN, Infinity, 2, 4].map((quantity) => ({ ...order, previous: 1, quantity })),
  ]) {
    const rejected = updateProfile(purchased, op, now)
    assert.equal(rejected, purchased)
    assert.equal(awardFor(purchased, rejected, op), undefined)
  }
  const refreshed = updateProfile(purchased, order, later)
  assert.equal(refreshed.day.purchases, undefined)
  assert.equal(refreshed.heroes.coins, 200)
  assert.equal(updateProfile(refreshed, order, later), refreshed)
  const next = updateProfile(refreshed, { ...order, day: refreshed.day.key }, later)
  assert.deepEqual(next.day.purchases, { manuals: 1 })
  assert.equal(next.heroes.coins, 0)
  assert.equal(next.heroes.manuals, p.heroes.manuals + 6)
})
