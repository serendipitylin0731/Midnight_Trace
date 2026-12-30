import assert from 'node:assert/strict'
import test from 'node:test'
import { organizations, ranks, roles, teams } from '../src/game/roles'
import { pairingByOrg } from '../src/game/links'
import {
  baseUnit,
  daysToTrade,
  heroIds,
  starterHeroes,
  tradeRoster,
  voucherPrice,
  voucherYield,
} from '../src/ui/hub/heroes'
import { checkedProfile } from '../src/ui/hub/profileStore'
import { backupData, parseBackup } from '../src/ui/hub/profileTransfer'
import { newProfile, updateProfile, type Action, type Profile } from '../src/ui/hub/progress'
import { awardFor } from '../src/ui/hub/rewards'
import { emptyPassport } from '../src/ui/passport'

const now = new Date(2026, 11, 31, 23, 59).getTime()
const midnight = new Date(2027, 0, 1).getTime()
const day = newProfile(now).day.key
const convert = { type: 'convertCopies', id: 'swift', previous: 3, quantity: 2, balance: 0 } as const
const activate = { type: 'activateBond', id: 'swift', org: 'chart', previous: 3 } as const
const redeem = { type: 'redeemHero', id: tradeRoster(day)[0], day, balance: 2000, previous: -1 } as const

function reject(p: Profile, action: Action, at = now) {
  const next = updateProfile(p, action, at)
  assert.equal(next, p)
  assert.equal(awardFor(p, next, action), undefined)
}

test('一张本人的同名卡永久激活一个组织，未持有、跨阵营、重复激活和陈旧确认均无效', () => {
  let p = newProfile(now)
  reject(p, { ...activate, previous: 0 })
  reject(p, { ...activate, id: 'guide', previous: 0 })
  p.heroes.units.swift!.copies = 3
  reject(p, { ...activate, org: 'wave' })
  reject(p, { ...activate, previous: 2 })
  const switched = updateProfile(p, convert, now)
  reject(switched, activate)
  const next = updateProfile(p, activate, now)
  assert.deepEqual(next.heroes.units.swift, { ...baseUnit('swift'), copies: 2, bonds: ['chart'] })
  assert.equal(p.heroes.units.swift!.copies, 3)
  reject(next, activate)
  reject(next, { ...activate, previous: 2 })
  reject(next, convert)
  assert.deepEqual(next.heroes.units.hound, p.heroes.units.hound)
  const receipt = awardFor(p, next, activate)!
  assert.match(receipt.source, /飞影同名卡 ×1.*剩余 2/)
  assert.equal(receipt.items[0].kind, 'bond')
  assert.equal(receipt.items[0].name, pairingByOrg('swift', 'chart')!.name)
  assert.ok(receipt.details.join('').includes(organizations.chart.name))
  p = updateProfile(next, { ...activate, org: 'rush', previous: 2 }, now)
  assert.deepEqual(p.heroes.units.swift!.bonds, ['chart', 'rush'])
  assert.equal(p.heroes.units.swift!.copies, 1)
})

test('两阵营每位特员可分别激活五个组织，包含同组织搭档，满级后依然可用', () => {
  for (const id of heroIds) {
    let p = newProfile(now)
    const orgs = teams[roles[id].side]
    p.heroes.units[id] = { ...baseUnit(id), level: 5, copies: orgs.length }
    for (const [index, org] of orgs.entries()) {
      const action = { type: 'activateBond', id, org, previous: orgs.length - index } as const
      const next = updateProfile(p, action, now)
      assert.equal(next.heroes.units[id]!.copies, action.previous - 1)
      assert.equal(awardFor(p, next, action)?.items[0].id, id)
      p = next
    }
    assert.deepEqual(p.heroes.units[id]!.bonds, orgs)
  }
})

test('同名卡按稀有度批量换券，扣卡、到账和余量一致，保留已激活特性', () => {
  assert.deepEqual(
    ranks.map((r) => voucherYield[r]),
    [2, 6, 24, 100],
  )
  for (const id of heroIds) {
    const p = newProfile(now)
    const unit = { ...baseUnit(id), copies: 3, bonds: [roles[id].org] }
    p.heroes.units[id] = unit
    p.heroes.vouchers = 11
    const action = { ...convert, id, balance: 11 }
    const next = updateProfile(p, action, now)
    const amount = 2 * voucherYield[roles[id].rank]
    assert.deepEqual(next.heroes.units[id], { ...unit, copies: 1 })
    assert.equal(next.heroes.vouchers, 11 + amount)
    const receipt = awardFor(p, next, action)!
    assert.match(receipt.source, /同名卡 ×2.*剩余 1/)
    assert.deepEqual(
      receipt.items.map(({ kind, amount, total }) => [kind, amount, total]),
      [['vouchers', amount, amount + 11]],
    )
    reject(next, action)
  }
})

test('换券拒绝余额或卡数过期、重复提交、越界数量和溢出', () => {
  const p = newProfile(now)
  p.heroes.units.swift!.copies = 3
  for (const quantity of [0, -1, 0.5, 4, Infinity, NaN]) reject(p, { ...convert, quantity })
  reject(p, { ...convert, previous: 4 })
  reject(p, { ...convert, balance: 10 })
  reject(p, { ...convert, id: 'guide', previous: -1 })
  reject(p, { ...convert, id: '__proto__' })
  const next = updateProfile(p, { ...convert, quantity: 3 }, now)
  reject(next, { ...convert, previous: 0, balance: next.heroes.vouchers, quantity: 1 })
  p.heroes.vouchers = Number.MAX_SAFE_INTEGER
  reject(p, { ...convert, balance: p.heroes.vouchers })
})

test('每日十人，两阵营各五名，固定一名 SR 和四至五名 B，六天覆盖全部可兑换特员', () => {
  const rotations = Array.from({ length: 6 }, (_, i) => tradeRoster(day + i))
  for (const [i, ids] of rotations.entries()) {
    assert.equal(ids.length, 10)
    assert.equal(new Set(ids).size, 10)
    assert.equal(ids.filter((id) => roles[id].rank === 'SR').length, 1)
    assert.ok([4, 5].includes(ids.filter((id) => roles[id].rank === 'B').length))
    assert.deepEqual(tradeRoster(day + i + 6), ids)
    for (const side of ['runner', 'hunter']) {
      const members = ids.filter((id) => roles[id].side === side)
      assert.equal(members.length, 5)
      assert.ok(members.filter((id) => roles[id].rank === 'B').length >= 2)
    }
    for (const id of ids) {
      assert.equal(daysToTrade(id, day + i), 0)
      assert.equal(
        daysToTrade(id, day),
        rotations.findIndex((shift) => shift.includes(id)),
      )
      if (roles[id].rank !== 'B') assert.equal(rotations.filter((shift) => shift.includes(id)).length, 1)
    }
  }
  const pool = new Set(rotations.flat())
  assert.equal(pool.size, 48)
  assert.deepEqual(pool, new Set(heroIds.filter((id) => !starterHeroes.includes(id))))
  for (const id of starterHeroes) assert.equal(daysToTrade(id, day), undefined)
})

test('首次兑换四档特员准确扣券并解锁头像，不消耗车票或改变保底，当日不能再次兑换', () => {
  assert.deepEqual(
    ranks.map((r) => voucherPrice[r]),
    [10, 40, 160, 640],
  )
  for (let offset = 0; offset < 6; offset++) {
    const at = new Date(2026, 11, 31 + offset, 12).getTime()
    for (const id of tradeRoster(day + offset)) {
      const p = newProfile(at)
      const price = voucherPrice[roles[id].rank]
      Object.assign(p.heroes, { pity: 48, dry: 8, total: 48, vouchers: price - 1 })
      const order = { ...redeem, id, day: p.day.key, balance: price }
      reject(p, { ...order, balance: price - 1 }, at)
      p.heroes.vouchers = price
      const next = updateProfile(p, order, at)
      assert.deepEqual(next.heroes, {
        ...p.heroes,
        vouchers: 0,
        units: { ...p.heroes.units, [id]: baseUnit(id) },
      })
      assert.ok(next.items.owned.includes('portrait-' + id))
      const receipt = awardFor(p, next, order)!
      assert.ok(receipt.source.includes('特员兑换券 ×' + price))
      assert.equal(receipt.items.length, 1)
      assert.equal(receipt.items[0].kind, 'hero')
      assert.equal(receipt.items[0].id, id)
      reject(next, { ...order, previous: 0 }, at)
      next.heroes.vouchers = price
      reject(next, { ...order, previous: 0 }, at)
    }
  }
})

test('已拥有的 SR 兑换一张同名卡，保留等级和搭档，次数跨刷新和备份保留，下期恢复', () => {
  const p = newProfile(now)
  const id = redeem.id
  assert.equal(roles[id].rank, 'SR')
  const existing = { ...baseUnit(id), level: 5, copies: 2, bonds: [roles[id].org] }
  p.heroes.units[id] = existing
  p.heroes.vouchers = redeem.balance
  reject(p, redeem)
  const order = { ...redeem, previous: 2 }
  const next = updateProfile(p, order, now)
  assert.deepEqual(next.heroes.units[id], { ...existing, copies: 3 })
  assert.equal(next.heroes.vouchers, redeem.balance - voucherPrice.SR)
  assert.deepEqual(next.day.trades, [id])
  const receipt = awardFor(p, next, order)!
  assert.equal(receipt.title, '同名卡已到账')
  assert.deepEqual(receipt.items, [
    { kind: 'hero', name: roles[id].name + '同名卡', id, amount: 1, total: 3 },
  ])
  const loaded = parseBackup(backupData(next, now))!.profile
  const second = { ...order, previous: 3, balance: next.heroes.vouchers }
  reject(loaded, second)
  const renewed = updateProfile(loaded, { ...second, day: day + 6 }, new Date(2027, 0, 6, 12).getTime())
  assert.equal(renewed.heroes.units[id]!.copies, 4)
  assert.equal(renewed.heroes.vouchers, redeem.balance - 2 * voucherPrice.SR)
})

test('不允许过期的同名卡数量和超出安全上限的重复兑换', () => {
  const p = newProfile(now)
  p.heroes.vouchers = redeem.balance
  p.heroes.units[redeem.id] = { ...baseUnit(redeem.id), copies: Number.MAX_SAFE_INTEGER }
  reject(p, { ...redeem, previous: 1 })
  reject(p, { ...redeem, previous: Number.MAX_SAFE_INTEGER })
})

test('跨年零点换班，禁止非当日名单、旧确认、回拨时钟与陈旧余额', () => {
  const p = newProfile(now)
  p.heroes.vouchers = redeem.balance
  const tomorrow = { ...redeem, id: tradeRoster(day + 1)[0], day: day + 1 }
  reject(p, { ...redeem, id: tomorrow.id })
  reject(p, { ...redeem, id: 'swift' })
  reject(p, { ...redeem, balance: redeem.balance - 1 })
  reject(p, { ...redeem, day: day - 6 })
  reject(p, tomorrow)
  const rolled = updateProfile(p, redeem, midnight)
  assert.equal(rolled.day.key, day + 1)
  assert.deepEqual(rolled.heroes, p.heroes)
  assert.equal(awardFor(p, rolled, redeem), undefined)
  reject(rolled, redeem, now)
  reject(rolled, tomorrow, now)
  reject(rolled, { ...redeem, day: day + 1 }, midnight)
  const next = updateProfile(rolled, tomorrow, midnight)
  assert.ok(next.heroes.units[tomorrow.id])
  assert.equal(next.heroes.vouchers, redeem.balance - voucherPrice[roles[tomorrow.id].rank])
})

test('旧档从零券、未激活起步，换券和已解锁组织随存档迁移，拒绝损坏的备份', () => {
  const p = newProfile(now)
  p.heroes.units.swift!.copies = 3
  const legacy = JSON.parse(backupData(p, now))
  delete legacy.profile.heroes.vouchers
  assert.deepEqual(parseBackup(JSON.stringify(legacy))?.profile, p)
  assert.deepEqual(checkedProfile(legacy.profile, emptyPassport(), now), p)
  const active = updateProfile(p, activate, now)
  const next = updateProfile(active, { ...convert, previous: 2 }, now)
  assert.deepEqual(parseBackup(backupData(next, now))?.profile, next)
  assert.deepEqual(checkedProfile(next, emptyPassport(), now), next)
  const corrupt = JSON.parse(backupData(next, now))
  corrupt.profile.heroes.vouchers = -1
  assert.equal(parseBackup(JSON.stringify(corrupt)), null)
  corrupt.profile.heroes.vouchers = 0
  corrupt.profile.heroes.units.swift.bonds = ['chart', 'chart', 'wave', 'unknown']
  assert.equal(parseBackup(JSON.stringify(corrupt)), null)
  const recovered = checkedProfile(corrupt.profile, emptyPassport(), now)
  assert.deepEqual(recovered.heroes.units.swift!.bonds, ['chart'])
})
