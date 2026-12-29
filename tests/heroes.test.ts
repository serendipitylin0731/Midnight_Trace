import assert from 'node:assert/strict'
import test from 'node:test'
import { roles, ranks } from '../src/game/roles'
import { badgeCode, profiles } from '../src/ui/hub/profiles'
import { skillChoices, unlockLevels } from '../src/game/abilities'
import { allowedLineup, knownSkills, pool, fitHumans, ownedFirst } from '../src/game/availability'
import { draftLineup } from '../src/game/lineup'
import { boards } from '../src/maps/catalog'
import { teamOptions } from '../src/teamSizes'
import {
  checkedHeroes,
  heroIds,
  grantHero,
  handleHero,
  newHeroes,
  ownedCount,
  priceAt,
  trainingPlan,
  starterHeroes,
  bonus,
  readyUpgrade,
  remaining,
  supply,
  type Heroes,
} from '../src/ui/hub/heroes'
import { newProfile, updateProfile } from '../src/ui/hub/progress'
import { checkedProfile } from '../src/ui/hub/profileStore'
import { backupData, parseBackup } from '../src/ui/hub/profileTransfer'
import { emptyPassport } from '../src/ui/passport'
import { seats } from '../src/ui/session'
const at = Date.now()

import { banners, guarantee, highGuarantee, fares, heroIds as cast, rates, roll } from '../src/ui/hub/banners'
import { materials, craft, payable, stockEntries, loot } from '../src/ui/hub/materials'
const draw = (h: Heroes, banner = banners[0].id, count: 1 | 10 = 1, n = 0.99) =>
  handleHero(h, { type: 'recruit', banner, count, expectedTotal: h.total }, at, () => n)
test('持有状态一律优先，组内按给定条件排列，同值保留原顺序', () => {
  const units = newHeroes().units
  const ids = ['bastion', 'hound', 'moon', 'swift']
  assert.deepEqual(ids.slice().sort(ownedFirst(units)), ['hound', 'swift', 'bastion', 'moon'])
  const score = (id: string) => ({ swift: 1, hound: 0, moon: 8, bastion: 6 })[id] ?? 0
  assert.deepEqual(ids.slice().sort(ownedFirst(units, score)), ['swift', 'hound', 'moon', 'bastion'])
  assert.deepEqual(ids.slice().sort(ownedFirst({}, score)), ['moon', 'bastion', 'swift', 'hound'])
})
test('新档案含两名 B 级起始特员，所有地图和人数选项的私密阵容都能填满', () => {
  const h = newHeroes()
  assert.equal(ownedCount(h), 2)
  assert.equal(pool('runner', h.units).length, 1)
  assert.equal(pool('hunter', h.units).length, 1)
  for (const { board } of boards)
    for (const team of teamOptions(board)) {
      const options = { ...board.settings, ...team }
      const requests = seats(options).map((q) => q.id)
      const humans = fitHumans(options, requests, h.units)
      assert.deepEqual(humans, ['runner1', 'hunter1'])
      assert.throws(() => allowedLineup(options, h.units, requests))
      for (const people of [humans, ['runner' + team.runners, 'hunter' + team.hunters]]) {
        for (const legal of [
          allowedLineup(options, h.units, people),
          draftLineup(options, 2741, undefined, h.units, people),
        ]) {
          const players = seats(legal)
          assert.equal(new Set(players.map((v) => v.role)).size, team.runners + team.hunters)
          for (const p of players) {
            assert.equal(roles[p.role].side, p.side)
            if (people.includes(p.id)) {
              assert.ok(h.units[p.role])
              assert.equal(roles[p.role].rank, 'B')
              assert.equal(legal.abilities?.[p.id], p.role)
            }
            assert.equal(ownedCount(h), 2)
          }
        }
      }
    }
})

test('每个池有独立主推名单，所有等级和技能配置完整，SR 和 S 可以歪', () => {
  assert.deepEqual(starterHeroes, ['swift', 'hound'])
  assert.ok(banners.length >= 2)
  assert.equal(new Set(banners.flatMap((b) => [b.sr, ...b.s])).size, banners.length * 3)
  assert.deepEqual(
    ranks.map((rank) => cast.filter((id) => roles[id].rank === rank).length),
    [16, 18, 10, 6],
  )
  for (const b of banners) {
    assert.equal(roles[b.sr].rank, 'SR')
    assert.deepEqual(
      b.s.map((k) => roles[k].rank),
      ['S', 'S'],
    )
    function sample(...values: number[]) {
      return roll(b, 0, 0, () => values.shift() ?? 0.5)
    }
    assert.equal(sample(0, 0.59999).id, b.sr)
    assert.notEqual(sample(0.01999, 0.6).id, b.sr)
    assert.equal(sample(0.02, 0.6999, 0.4).id, b.s[0])
    assert.equal(sample(0.10999, 0.2, 0.9).id, b.s[1])
    assert.ok(!b.s.includes(sample(0.02, 0.7).id))
    assert.equal(sample(0.11).rank, 'A')
    assert.equal(sample(0.41).rank, 'B')
    assert.equal(sample(0.99999).rank, 'B')
  }
  assert.deepEqual(rates(49, 9), { SR: 100, S: 0, A: 0, B: 0 })
  assert.equal(rates(0, 9).S, 98)
})
test('三个池共享逐抽保底，十连中途命中重置，票价和请求校验不可绕过', () => {
  const start = newHeroes()
  assert.equal(start.tickets, fares[1])
  const funded = { ...start, tickets: 200 }
  let h = funded
  for (let i = 1; i <= guarantee; i++) {
    h = draw(h, banners[i % 3].id)
    const d = h.journal[0]
    const rank = roles[d.id].rank
    assert.equal(d.number, i)
    assert.equal(rank, i === guarantee ? 'SR' : i % highGuarantee === 0 ? 'S' : 'B')
    assert.equal(d.guaranteed, i === guarantee)
    assert.equal(d.target, false)
  }
  assert.equal(h.pity, 0)
  assert.equal(h.dry, 0)
  assert.equal(h.tickets, 50)
  const ten = draw({ ...funded, pity: 45, total: 45 }, 'crescent', 10)
  assert.equal(ten.journal[5].guaranteed, true)
  assert.equal(ten.journal[5].number, 50)
  assert.equal(ten.pity, 5)
  assert.equal(ten.tickets, 172)
  assert.equal(ten.journal.length, 10)
  assert.equal(draw(h, '?', 1), h)
  assert.equal(draw(start, 'lantern', 10), start)
  assert.equal(
    handleHero(h, { type: 'recruit', banner: 'lantern', count: 1, expectedTotal: h.total - 1 }, at),
    h,
  )
  assert.equal(draw(h, 'lantern', 10).journal.length, 50)
  assert.equal(funded.total, 0)
  assert.deepEqual(checkedHeroes(h), h)
})
test('限定皮肤独立掉落，不占十连名额，不重复也不能从商城购买', () => {
  for (const b of banners) {
    const p = newProfile(at)
    p.heroes.tickets = 100
    p.heroes.coins = 600
    const action = { type: 'recruit', banner: b.id, count: 10, expectedTotal: 0 } as const
    const first = updateProfile(p, action, at, () => 0)
    assert.equal(first.heroes.journal.length, 10)
    assert.ok(first.heroes.journal.every((d) => d.id === b.sr))
    const next = updateProfile(first, { ...action, expectedTotal: 10 }, at, () => 0)
    assert.equal(next.heroes.journal.filter((d) => d.costume).length, Number(!!b.bonus))
    assert.equal(next.heroes.tickets, 44)
    if (b.bonus) {
      assert.equal(updateProfile(p, { type: 'swap', id: b.bonus }, at), p)
      assert.equal(next.items.owned.filter((k) => k === b.bonus).length, 1)
    }
    assert.deepEqual(checkedProfile(next, emptyPassport(), at), next)
  }
})
test('全部 50 人逐级收取同名卡、指定专精、芯片、手册及币，仅在对应阶段解锁新技能', () => {
  for (const id of heroIds) {
    const options = skillChoices(id),
      levels = unlockLevels(id)
    assert.equal(options.length, ranks.indexOf(roles[id].rank) + 1)
    assert.equal(options.length, levels.length)
    assert.equal(roles[id].rank === 'B', options.length === 1)
    let h = newHeroes([id])
    const { cost, missing } = trainingPlan(h, id, 5)
    assert.equal(cost.coins, 1280)
    assert.equal(cost.copies, remaining(id, 1))
    assert.equal(missing.manuals, cost.manuals - h.manuals)
    assert.ok(Object.keys(cost.stock).length >= 10)
    for (let l = 1; l < 5; l++) {
      const action = { type: 'upgrade', id, level: l } as const
      const price = priceAt(id, l)
      assert.equal(price.coins, [120, 220, 380, 560][l - 1])
      assert.ok(price.copies && price.coins && price.manuals && price.chips)
      const [[key]] = stockEntries(price.stock)
      assert.equal(stockEntries(price.stock).length, 3)
      assert.equal(key, roles[id].style + '-' + l)
      assert.ok(!readyUpgrade(h, id))
      assert.equal(handleHero(h, action, at), h)
      for (let j = 0; j < price.copies; j++) h = grantHero(h, id).next
      h = supply(h, price)
      for (const [item, n] of stockEntries(price.stock)) {
        const short = { ...h, stock: { ...h.stock, [item]: n - 1 } }
        assert.equal(handleHero(short, action, at), short)
      }
      const broke = { ...h, coins: h.coins - 1 }
      assert.equal(handleHero(broke, action, at), broke)
      assert.equal(readyUpgrade(h, id), true)
      const after = handleHero(h, action, at)
      assert.equal(after.units[id]?.copies, 0)
      assert.equal(after.units[id]?.level, l + 1)
      assert.equal(after.coins, 0)
      assert.equal(after.manuals, 3)
      assert.equal(after.chips, 0)
      assert.deepEqual(after.stock, {})
      assert.deepEqual(
        knownSkills(id, after.units),
        options.filter((_, i) => levels[i] <= l + 1),
      )
      assert.equal(handleHero(after, action, at), after)
      h = after
    }
    const excess = grantHero(h, id)
    assert.equal(excess.result, 'recycled')
    assert.equal(excess.next.chips, bonus.chips)
    assert.equal(excess.next.manuals, 3 + bonus.manuals)
    assert.equal(readyUpgrade(h, id), false)
  }
})
test('合成检查三种原料和阶位，拒绝负数、非整数和超量操作', () => {
  assert.equal(materials.length, 40)
  const h = supply(newHeroes(), { stock: { 'speed-1': 4, 'metal-1': 2, 'power-1': 2, 'intel-2': 5 } })
  for (const count of [-1, 0, 3, 1.2, NaN, Infinity]) assert.equal(craft(h, 'speed-2', count), h)
  assert.equal(craft(h, 'intel-1', 1), h)
  assert.equal(craft(h, 'speed-3', 1), h)
  const next = craft(h, 'speed-2', 2)
  assert.deepEqual(next.stock, { 'speed-2': 2, 'intel-2': 5 })
  assert.equal(craft(next, 'intel-3', 1), next)
  assert.deepEqual(h.stock, { 'speed-1': 4, 'metal-1': 2, 'power-1': 2, 'intel-2': 5 })
})
test('旧账号保留已得特员及皮肤，旧代币换算一次，修复越级装备和非法材料', () => {
  const p = newProfile(at)
  const old = JSON.parse(JSON.stringify(p))
  old.version = 2
  Object.assign(old.items, { passes: 11, pieces: 200, pity: 12, rarePity: 4, total: 20 })
  old.items.owned.push('skin-ace')
  old.heroes.units.ace = { level: 2, copies: 1, ability: 'master-ace' }
  old.heroes.misses = { runner: 2, hunter: 1 }
  old.heroes.stock = { fake: 999, 'speed-1': 0, 'support-2': 3 }
  const migrated = checkedProfile(old, emptyPassport(), at)
  assert.equal(migrated.version, 4)
  assert.deepEqual(migrated.heroes.stock, { 'support-2': 3 })
  assert.equal(migrated.heroes.units.ace?.ability, 'ace')
  assert.equal(migrated.heroes.pity, 15)
  assert.equal(migrated.heroes.dry, 7)
  assert.equal(migrated.heroes.coins, 270)
  assert.ok(migrated.items.owned.includes('skin-ace'))
  assert.ok(migrated.items.owned.includes('portrait-ace'))
  assert.deepEqual(parseBackup(backupData(migrated, at))?.profile, migrated)
  assert.deepEqual(checkedProfile(migrated, emptyPassport(), at), migrated)
})
test('每名特员都有独立编号、定位、登场台词和实战建议', () => {
  assert.deepEqual(Object.keys(profiles).sort(), [...heroIds].sort())
  assert.equal(new Set(heroIds.map(badgeCode)).size, heroIds.length)
  for (const i of [0, 1, 2]) {
    assert.equal(new Set(heroIds.map((id) => profiles[id][i])).size, heroIds.length)
    assert.ok(heroIds.every((id) => profiles[id][i].trim()))
  }
})

import { beginner, inBanner, inaugural, featuredIds } from '../src/ui/hub/banners'
test('初见专列仅能十连一次，保底独立且会随进度保留', () => {
  const account = { ...newHeroes(), tickets: 100, pity: 49, dry: 9 }
  assert.equal(draw(account, beginner.id, 1), account)
  const poor = { ...account, tickets: 13 }
  assert.equal(draw({ ...account, tickets: 14 }, beginner.id, 10).tickets, 0)
  assert.equal(draw(poor, beginner.id, 10), poor)
  const next = draw(account, beginner.id, 10)
  assert.equal(next.tickets, 86)
  assert.equal(next.total, 10)
  assert.equal(next.firstTrainUsed, true)
  assert.equal(next.pity, 49)
  assert.equal(next.dry, 9)
  assert.ok(next.journal.every((d) => !d.costume))
  assert.equal(next.journal.filter((d) => roles[d.id].rank === 'SR').length, 1)
  assert.equal(roles[next.journal[0].id].rank, 'SR')
  assert.equal(next.journal[0].guaranteed, true)
  assert.equal(draw(next, beginner.id, 10), next)
  const after = draw(next)
  assert.equal(roles[after.journal[0].id].rank, 'SR')
  assert.equal(after.pity, 0)
  const old = newProfile(at)
  old.heroes = after
  const restored = checkedProfile(old, emptyPassport(), at)
  assert.equal(restored.heroes.firstTrainUsed, true)
  assert.equal(draw(restored.heroes, beginner.id, 10), restored.heroes)
  const spent = { ...after, journal: [] }
  assert.equal(checkedProfile({ ...old, heroes: spent }, emptyPassport(), at).heroes.firstTrainUsed, true)
  const many = draw(account, beginner.id, 10, 0)
  assert.equal(many.journal.filter((d) => d.guaranteed).length, 0)
  assert.equal(many.journal.filter((d) => roles[d.id].rank === 'SR').length, 10)
})
test('新手池的两档指定特员都从夜渡盟和巡轨署各取两人', () => {
  assert.equal(new Set(featuredIds(beginner)).size, 8)
  assert.equal(inBanner(beginner).length, 42)
  for (const rank of ['SR', 'S'] as const) {
    const list = inaugural[rank]
    for (const side of ['runner', 'hunter'])
      assert.equal(list.filter((id) => roles[id].rank === rank && roles[id].side === side).length, 2)
    for (const [i, id] of list.entries()) {
      const sample = [rank === 'SR' ? 0 : 0.02, (i + 0.5) / list.length]
      assert.equal(roll(beginner, 0, 0, () => sample.shift()!).id, id)
    }
  }
})
